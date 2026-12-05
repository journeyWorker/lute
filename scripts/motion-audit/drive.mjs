// Run the motion-audit scenarios against a running site or player demo with
// puppeteer-core and any Chromium (CI-style, outside the omp browser tool).
//
//   bun scripts/motion-audit/drive.mjs website http://localhost:4341 <outDir> [scenario ...]
//   bun scripts/motion-audit/drive.mjs player  http://localhost:4333 <outDir> [scenario ...]
//
// Needs puppeteer-core (not a repo dependency: `bun add --no-save puppeteer-core`).
// CHROME=/path/to/chrome overrides the browser (else PLAYWRIGHT_BROWSERS_PATH or ~/.cache/ms-playwright); scenarios are the ids in
// website.mjs / player/scenarios.mjs (exact match). Then run analyze.mjs on <outDir>.
import puppeteer from "puppeteer-core"
import { existsSync, readdirSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"

const [kind, base, outDir, ...only] = process.argv.slice(2)
if (!["website", "player"].includes(kind) || base === undefined || outDir === undefined) {
  console.error("usage: drive.mjs <website|player> <base-url> <out-dir> [scenario ...]")
  process.exit(2)
}

const findChrome = () => {
  if (process.env.CHROME) return process.env.CHROME
  const cache = process.env.PLAYWRIGHT_BROWSERS_PATH ?? join(homedir(), ".cache/ms-playwright")
  const dir = readdirSync(cache).find((name) => name.startsWith("chromium-"))
  if (dir === undefined) throw new Error("no Chromium: set CHROME or run `bunx playwright install chromium`")
  const root = join(cache, dir)
  return existsSync(join(root, "chrome-linux64/chrome")) ? join(root, "chrome-linux64/chrome") : join(root, "chrome-linux/chrome")
}

const browser = await puppeteer.launch({
  executablePath: findChrome(),
  headless: true,
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required", "--disable-dev-shm-usage"]
})
try {
  const module = kind === "website" ? await import("./website.mjs") : await import("./player/scenarios.mjs")
  const names = (kind === "website" ? module.scenarios(base) : module.scenarios(base)).map((scenario) => scenario.name)
  const wanted = only.length === 0 ? names : only
  for (const name of wanted) {
    const run = kind === "website" ? module.runWebsite : module.runPlayer
    // A fresh page per scenario: a recorded page is left mid-screencast and slows the next navigation.
    const page = await browser.newPage()
    const [result] = (await run(page, { base, outDir, only: [name] })).filter((entry) => entry.name === name)
    await page.close()
    console.log(JSON.stringify(result))
  }
} finally {
  await browser.close()
}
