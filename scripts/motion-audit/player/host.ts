// Harness host for the player motion audit: the demo's mount plus a read-only
// probe of the Pixi scene graph, so a scenario can wait for "the choice menu is
// on screen" or "a CG is up" instead of counting key presses. The shipped demo
// (examples/player-demo/web) is unchanged.
import { mountPlayer } from "../../../packages/player-web/src/index.ts"
import { pixiAppOf } from "../../../packages/player-web/src/engine/app.ts"
import type { PlayerAction, PlayerView } from "../../../packages/player/src/index.ts"
import type { Container } from "pixi.js"

const host = document.querySelector<HTMLDivElement>("#player")
if (host === null) throw new Error("player host is missing")
host.focus()
const player = await mountPlayer(host, {
  bindings: { url: "/player.bindings.yaml" },
  bundleUrl: "/bundle/",
  wasmUrl: "/wasm/lute_runtime_wasm_bg.wasm",
  assetsUrl: "/assets/",
  storageKey: "lute-motion-audit"
})

const labelled = (container: Container): ReadonlyArray<string> => container.children.map((child) => child.label)
const find = (container: Container, label: string): Container | undefined => container.children.find((child) => child.label === label) as Container | undefined

Object.assign(window, {
  luteProbe: {
    view: (): Promise<PlayerView> => player.view(),
    act: (action: PlayerAction): Promise<void> => player.act(action),
    /** What is on the Pixi stage right now (labels and visibility; alpha of the element when it has one). */
    stage: () => {
      const app = pixiAppOf(host)
      if (app === undefined) return undefined
      const { layers } = app
      const dialogue = find(layers.dialogue, "DialogueWindow")
      const choice = find(layers.choice, "ChoiceMenu")
      return {
        background: labelled(layers.background),
        actors: labelled(layers.actors),
        cg: labelled(layers.cg),
        video: labelled(layers.video),
        dialogue: dialogue === undefined ? undefined : { visible: dialogue.visible, alpha: dialogue.alpha },
        choice: choice === undefined ? undefined : { visible: choice.visible, alpha: choice.alpha },
        overlay: labelled(layers.overlay),
        camera: { alpha: layers.camera.alpha, scale: layers.camera.scale.x, x: layers.camera.x, y: layers.camera.y }
      }
    }
  }
})
