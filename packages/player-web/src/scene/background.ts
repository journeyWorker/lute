import { Effect } from "effect";
import { Container, Sprite } from "pixi.js";
import type { EffectSpec, Stage } from "@lute-lang/player";
import type { Bindings } from "@lute-lang/player";
import { crossfade, fade } from "../engine/behaviours.js";
import { ending, launch } from "../engine/presence.js";
import { sceneMotion } from "../motion.js";
import type { WorldShape, Theme } from "../engine/types.js";
import {
  assetFile,
  placeholder,
  type TextureAssets,
  textureFor,
  transitionDuration,
} from "./shared.js";

export const backgroundFile = (bindings: Bindings, bg: Stage["bg"]): string | undefined => {
  if (bg === null || bg === undefined) return undefined;
  const bound =
    bg.location === undefined || bg.location === null
      ? undefined
      : bindings.backgrounds?.[bg.location];
  return bg.time !== undefined && bg.time !== null
    ? (bound?.times?.[bg.time] ?? bound?.image ?? assetFile(bindings, bg.assetId ?? undefined))
    : (bound?.image ?? assetFile(bindings, bg.assetId ?? undefined));
};

/** Full-design-resolution background with optional texture crossfade. */
export class Background {
  readonly target: Container;
  private readonly world: WorldShape;
  private readonly bindings: Bindings;
  private readonly assets: TextureAssets;
  private readonly theme: Theme;
  private readonly design: { readonly width: number; readonly height: number };
  private readonly logger: (message: string) => void;
  private readonly logged = new Set<string>();
  private current: Container | undefined;

  constructor(
    parent: Container,
    world: WorldShape,
    bindings: Bindings,
    assets: TextureAssets,
    design: { readonly width: number; readonly height: number },
    theme: Theme,
    logger: (message: string) => void = console.warn,
  ) {
    this.target = parent;
    this.world = world;
    this.bindings = bindings;
    this.assets = assets;
    this.design = design;
    this.theme = theme;
    this.logger = logger;
    parent.label = parent.label || "BackgroundLayer";
  }

  /**
   * Show a background. An authored transition (or duration) decides how it
   * arrives, and the cue waits for it. With none, the new background
   * cross-fades in with the player's default motion, without holding the story.
   */
  readonly set = (
    bg: Stage["bg"],
    transition: EffectSpec | undefined,
    instant = false,
    durationOverride?: number,
  ): Effect.Effect<void> => {
    const file = backgroundFile(this.bindings, bg);
    const texture = textureFor(this.assets, file);
    const next = new Container();
    if (file === undefined || texture === undefined) {
      const key = `background:${bg?.location ?? bg?.assetId ?? "missing"}`;
      if (!this.logged.has(key)) {
        this.logged.add(key);
        this.logger(`Missing binding ${key}`);
      }
      next.label = `Background:${key}`;
      placeholder(next, key, this.theme, this.design.width, this.design.height);
    } else {
      next.label = `Background:${file}`;
      const sprite = new Sprite(texture);
      sprite.label = `Texture:${file}`;
      sprite.width = this.design.width;
      sprite.height = this.design.height;
      next.addChild(sprite);
    }
    this.target.addChild(next);
    const previous = this.current;
    this.current = next;
    const authored = transition !== undefined || durationOverride !== undefined;
    const duration = instant
      ? 0
      : authored
        ? transitionDuration(
            durationOverride,
            typeof transition?.params.duration === "number" ? transition.params.duration : 0,
          )
        : sceneMotion().enter;
    if (duration <= 0) {
      previous?.destroy({ children: true });
      return Effect.void;
    }
    let behaviour;
    if (previous === undefined) {
      next.alpha = 0;
      behaviour = fade(next, 1, duration);
    } else {
      behaviour = ending(crossfade(previous, next, duration), () =>
        previous.destroy({ children: true }),
      );
    }
    if (authored) return this.world.run(this.target, behaviour);
    launch(this.world, this.target, behaviour);
    return Effect.void;
  };
}
