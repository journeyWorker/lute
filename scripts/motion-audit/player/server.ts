// Serves the player demo project with the audit host (host.ts) instead of the
// demo's own main.ts. Same compile and static layout as packages/player-web/scripts/demo.ts.
//   LUTE_BIN=lute PORT=4332 bun scripts/motion-audit/player/server.ts
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { tmpdir } from "node:os"

const repo = resolve(import.meta.dir, "../../..")
const project = join(repo, "examples/player-demo")
const output = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), "lute-motion-audit-"))
const bundle = join(output, "bundle")
mkdirSync(join(output, "wasm"), { recursive: true })
const lute = process.env.LUTE_BIN ?? "lute"
const compile = Bun.spawnSync([lute, "compile", "--project", project, "--locale-bundle", join(project, "locales/bundle.json"), "-o", bundle], { cwd: repo, env: { ...process.env, LUTE_TELEMETRY: "0" }, stdout: "inherit", stderr: "inherit" })
if (compile.exitCode !== 0) process.exit(compile.exitCode ?? 1)
const built = await Bun.build({
  entrypoints: [join(import.meta.dir, "host.ts")],
  outdir: output,
  naming: "main.js",
  target: "browser",
  plugins: [{
    name: "workspace-aliases",
    setup(build) {
      build.onResolve({ filter: /^@lute-lang\/player$/ }, () => ({ path: join(repo, "packages/player/src/index.ts") }))
      build.onResolve({ filter: /^@lute-lang\/runtime$/ }, () => ({ path: join(repo, "packages/runtime/src/index.ts") }))
      build.onResolve({ filter: /^@lute-lang\/runtime\/browser$/ }, () => ({ path: join(repo, "packages/runtime/src/browser.ts") }))
    }
  }]
})
if (!built.success) { for (const log of built.logs) console.error(log); process.exit(1) }
cpSync(join(repo, "packages/runtime/src/wasm/lute_runtime_wasm_bg.wasm"), join(output, "wasm", "lute_runtime_wasm_bg.wasm"))
const type = (path: string): string => path.endsWith(".html") ? "text/html; charset=utf-8" : path.endsWith(".js") ? "text/javascript; charset=utf-8" : path.endsWith(".json") ? "application/json" : path.endsWith(".yaml") ? "text/yaml; charset=utf-8" : path.endsWith(".png") ? "image/png" : path.endsWith(".wav") ? "audio/wav" : "application/octet-stream"
const file = (path: string): Response => existsSync(path) ? new Response(readFileSync(path), { headers: { "content-type": type(path), "cache-control": "no-cache" } }) : new Response("Not found", { status: 404 })
const server = Bun.serve({
  port: Number.parseInt(process.env.PORT ?? "4333", 10),
  fetch(request) {
    const path = new URL(request.url).pathname
    if (path === "/" || path === "/index.html") return file(join(project, "web/index.html"))
    if (path === "/main.js") return file(join(output, "main.js"))
    if (path === "/player.bindings.yaml") return file(join(project, "player.bindings.yaml"))
    if (path.startsWith("/bundle/")) return file(join(bundle, decodeURIComponent(path.slice("/bundle/".length))))
    if (path.startsWith("/wasm/")) return file(join(output, "wasm", decodeURIComponent(path.slice("/wasm/".length))))
    if (path.startsWith("/assets/")) return file(join(project, "assets", decodeURIComponent(path.slice("/assets/".length))))
    return new Response("Not found", { status: 404 })
  }
})
console.log(`Lute player demo: ${server.url}`)
