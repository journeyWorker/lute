// Page navigation cannot be judged from screencast frames: the browser stops
// delivering them while a new document commits. This probe asks the page
// instead: on the new document's `pagereveal` it records whether the browser
// ran a cross-document view transition, and how long until it finished.
//
//   bun scripts/motion-audit/navprobe.mjs <base-url> <out.json>
//
// Needs CHROME or PLAYWRIGHT_BROWSERS_PATH like drive.mjs.

import { existsSync, readdirSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
import puppeteer from "puppeteer-core"

const [base, out] = process.argv.slice(2)
if (base === undefined || out === undefined) {
  console.error("usage: navprobe.mjs <base-url> <out.json>")
  process.exit(2)
}

const findChrome = () => {
  if (process.env.CHROME) return process.env.CHROME
  const cache = process.env.PLAYWRIGHT_BROWSERS_PATH ?? join(homedir(), ".cache/ms-playwright")
  const dir = readdirSync(cache).find((name) => name.startsWith("chromium-"))
  const root = join(cache, dir)
  return existsSync(join(root, "chrome-linux64/chrome")) ? join(root, "chrome-linux64/chrome") : join(root, "chrome-linux/chrome")
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const STEPS = [
  { name: "docs page -> docs page (sidebar link)", from: "/getting-started/installation/", click: '#starlight__sidebar a[href$="/getting-started/first-scene/"]' },
  { name: "docs page -> landing (site title)", from: "/getting-started/installation/", click: "a.site-title" },
  { name: "landing -> docs page (Get started)", from: "/", click: ".gb-install__go", viewport: { width: 1536, height: 960 } },
  { name: "language switch en -> ko", from: "/getting-started/installation/", select: ["starlight-lang-select select", "/ko/getting-started/installation/"] }
]

// Same-document changes the page runs as a view transition (document.startViewTransition).
const IN_PAGE = [
  { name: "landing: turn-to choice (page turn)", url: "/", viewport: { width: 1536, height: 960 }, click: "a[data-choose]" },
  { name: "landing: spine section link", url: "/", viewport: { width: 1536, height: 960 }, click: ".gb-nav li:nth-child(3) a", reducedOnly: true },
  { name: "theme toggle light -> dark", url: "/getting-started/installation/", viewport: { width: 1280, height: 800 }, select: ["starlight-theme-select select", "dark"] }
]

const browser = await puppeteer.launch({
  executablePath: findChrome(),
  headless: true,
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"]
})
const results = []
const RUNS = 4
try {
  for (const reduced of [false, true]) {
    for (const step of STEPS) {
     const runs = []
     for (let run = 0; run < RUNS; run += 1) {
      const page = await browser.newPage()
      await page.bringToFront()
      await page.setViewport(step.viewport ?? { width: 1280, height: 800 })
      await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: reduced ? "reduce" : "no-preference" }])
      await page.evaluateOnNewDocument(() => {
        addEventListener("pagereveal", (event) => {
          const transition = event.viewTransition
          const started = performance.now()
          sessionStorage.setItem("lute-nav", JSON.stringify({ transition: transition !== null && transition !== undefined, fade: false, finished: null }))
          // No transition: the page's own arrival fade (lib/page-reveal.mjs) must be running instead.
          setTimeout(() => {
            const fade = document.documentElement.getAnimations().some((animation) => !(animation instanceof CSSTransition) && !(animation instanceof CSSAnimation))
            const seen = JSON.parse(sessionStorage.getItem("lute-nav") ?? "{}")
            sessionStorage.setItem("lute-nav", JSON.stringify({ ...seen, fade }))
          }, 0)
          transition?.finished.then(() => {
            { const seen = JSON.parse(sessionStorage.getItem("lute-nav") ?? "{}"); sessionStorage.setItem("lute-nav", JSON.stringify({ ...seen, transition: true, finished: Math.round(performance.now() - started) })) }
          })
        })
      })
      await page.goto(`${base}${step.from}`, { waitUntil: "load" })
      await sleep(500)
      await page.evaluate(() => sessionStorage.removeItem("lute-nav"))
      if (step.click) await Promise.all([page.waitForNavigation({ waitUntil: "load" }), page.click(step.click)])
      else await Promise.all([page.waitForNavigation({ waitUntil: "load" }), page.select(...step.select)])
      await sleep(900)
      const seen = await page.evaluate(() => sessionStorage.getItem("lute-nav"))
      runs.push(seen === null ? { transition: false, finished: null } : JSON.parse(seen))
      await page.close()
     }
     results.push({ step: step.name, reducedMotion: reduced, transitions: runs.filter((r) => r.transition).length, arrivalFades: runs.filter((r) => !r.transition && r.fade).length, runs: RUNS, finishedMs: runs.map((r) => r.finished) })
    }
  }
  for (const reduced of [false, true]) {
    for (const step of IN_PAGE) {
      if (step.reducedOnly && !reduced) continue
      const page = await browser.newPage()
      await page.bringToFront()
      await page.setViewport(step.viewport)
      await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: reduced ? "reduce" : "no-preference" }])
      await page.evaluateOnNewDocument(() => {
        const start = document.startViewTransition?.bind(document)
        if (start === undefined) return
        window.__vt = []
        document.startViewTransition = (update) => {
          const began = performance.now()
          const transition = start(update)
          const entry = { readyMs: null, finishedMs: null }
          window.__vt.push(entry)
          transition.ready.then(() => { entry.readyMs = Math.round(performance.now() - began) }, () => { entry.readyMs = "skipped" })
          transition.finished.then(() => { entry.finishedMs = Math.round(performance.now() - began) }, () => undefined)
          return transition
        }
      })
      await page.goto(`${base}${step.url}`, { waitUntil: "load" })
      await sleep(800)
      if (step.click) await page.click(step.click)
      else await page.select(...step.select)
      await sleep(1200)
      const seen = await page.evaluate(() => window.__vt ?? [])
      results.push({ step: step.name, reducedMotion: reduced, viewTransitions: seen.length, readyMs: seen.map((entry) => entry.readyMs), finishedMs: seen.map((entry) => entry.finishedMs) })
      await page.close()
    }
  }
} finally {
  await browser.close()
}
writeFileSync(out, `${JSON.stringify(results, null, 2)}\n`)
console.log(JSON.stringify(results))
