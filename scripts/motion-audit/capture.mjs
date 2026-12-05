// Frame capture for the UI motion audit (website + web player).
//
// `record` runs one scenario against a Puppeteer-style `page` (the omp
// `browser` tool's `tab.run({ page })`, or puppeteer with a CDP session): it
// starts a CDP screencast, runs `act`, lets the page settle, and writes every
// frame the compositor produced (~16 ms apart while anything moves) to
// `<outDir>/<name>/frame-NNN-<ms>ms.jpg` plus `capture.json`. It only captures:
// `analyze.mjs` (bun) measures the frames and writes the reports.
//
// Usage (inside `tab.run`):
//   const { record } = await import("/abs/path/scripts/motion-audit/capture.mjs")
//   await record(page, { outDir, name: "docs-nav", clip, act: async () => { ... } })

import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

/**
 * Record one scenario.
 * @param page Puppeteer-style page.
 * @param opts.outDir Evidence root; frames go to `<outDir>/<name>/`.
 * @param opts.name Scenario id (file-system safe).
 * @param opts.element Human description of the element (shown in the summary).
 * @param opts.clip Optional CSS-pixel rectangle to measure (default: the viewport).
 * @param opts.clips Optional named rectangles, each measured on its own (`clips` wins over `clip`).
 * @param opts.act Async function that triggers the change.
 * @param opts.settle Milliseconds to keep recording after `act` resolves (default 700).
 */
export const record = async (page, { outDir, name, element, clip, clips, act, settle = 700 }) => {
  const dir = join(outDir, name)
  mkdirSync(dir, { recursive: true })
  const cdp = await page.createCDPSession()
  const frames = []
  cdp.on("Page.screencastFrame", (event) => {
    frames.push({ at: event.metadata.timestamp * 1000, data: Buffer.from(event.data, "base64"), deviceWidth: event.metadata.deviceWidth })
    cdp.send("Page.screencastFrameAck", { sessionId: event.sessionId }).catch(() => undefined)
  })
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 75, everyNthFrame: 1 })
  for (let waited = 0; frames.length === 0 && waited < 2000; waited += 25) await sleep(25)
  await sleep(250)
  const baseline = Math.max(0, frames.length - 1)
  await act()
  await sleep(settle)
  await cdp.send("Page.stopScreencast").catch(() => undefined)
  await cdp.detach().catch(() => undefined)
  const kept = frames.slice(baseline).sort((a, b) => a.at - b.at)
  const t0 = kept[0]?.at ?? 0
  const files = kept.map((frame, i) => {
    const file = `frame-${String(i).padStart(3, "0")}-${String(Math.round(frame.at - t0)).padStart(4, "0")}ms.jpg`
    writeFileSync(join(dir, file), frame.data)
    return { file, ms: Math.round(frame.at - t0), deviceWidth: frame.deviceWidth }
  })
  writeFileSync(join(dir, "capture.json"), `${JSON.stringify({ name, element: element ?? name, clips: clips ?? (clip === undefined ? {} : { region: clip }), frames: files }, null, 2)}\n`)
  return { name, frames: files.length }
}

export { sleep }
