import { Container } from "pixi.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { appear, delayed, ending, vanish } from "../src/engine/presence.js";
import type { Behaviour } from "../src/engine/types.js";
import { MOTION, reducedMotion, sceneMotion, swapMotion, uiMotion } from "../src/motion.js";

/** Step a behaviour the way the world does, to its end; returns the frame count. */
const play = (behaviour: Behaviour, dt = 1 / 60): number => {
  let frames = 0;
  while (behaviour.update(dt) === "running" && frames < 1000) frames += 1;
  behaviour.dispose();
  return frames + 1;
};

const preferReducedMotion = (reduce: boolean): void => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce && query.includes("prefers-reduced-motion"),
    media: query,
  }));
};

afterEach(() => vi.unstubAllGlobals());

describe("motion tokens", () => {
  it("every exit is shorter than its enter, with and without reduced motion", () => {
    for (const reduce of [false, true]) {
      preferReducedMotion(reduce);
      for (const motion of [uiMotion(), sceneMotion(), swapMotion()])
        expect(motion.exit).toBeLessThan(motion.enter);
    }
  });

  it("reduced motion removes travel and shortens to the fade pair", () => {
    preferReducedMotion(true);
    expect(reducedMotion()).toBe(true);
    expect(uiMotion()).toEqual({ enter: MOTION.reducedEnter, exit: MOTION.reducedExit, slide: 0 });
    expect(sceneMotion().slide).toBe(0);
    preferReducedMotion(false);
    expect(uiMotion().slide).toBeGreaterThan(0);
  });

  it("without matchMedia (a non-browser host) motion is the full motion", () => {
    vi.stubGlobal("matchMedia", undefined);
    expect(reducedMotion()).toBe(false);
  });
});

describe("presence", () => {
  it("appear takes a target from nothing, low by the slide, to its rest state over the duration", () => {
    const target = new Container();
    target.y = 40;
    const behaviour = appear(target, { duration: 0.25, slide: 16, restY: 40 });
    expect(target.alpha).toBe(0);
    expect(target.y).toBe(56);
    const frames = play(behaviour);
    expect(frames).toBeGreaterThanOrEqual(14);
    expect(target.alpha).toBe(1);
    expect(target.y).toBe(40);
  });

  it("vanish fades to nothing over the duration and only then runs onGone", () => {
    const target = new Container();
    const gone = vi.fn();
    const behaviour = vanish(target, { duration: 0.15, slide: 8, restY: 0, onGone: gone });
    for (let i = 0; i < 4; i += 1) behaviour.update(1 / 60);
    expect(target.alpha).toBeLessThan(1);
    expect(target.alpha).toBeGreaterThan(0);
    expect(gone).not.toHaveBeenCalled();
    while (behaviour.update(1 / 60) === "running") continue;
    behaviour.dispose();
    expect(target.alpha).toBe(0);
    expect(gone).toHaveBeenCalledTimes(1);
  });

  it("a cancelled exit never reports itself gone (the thing was shown again)", () => {
    const gone = vi.fn();
    const behaviour = vanish(new Container(), { duration: 0.15, restY: 0, onGone: gone });
    behaviour.update(0.05);
    behaviour.dispose();
    expect(gone).not.toHaveBeenCalled();
  });

  it("an exit finished early (skip, finishAll) still reports gone, once", () => {
    const gone = vi.fn();
    const behaviour = vanish(new Container(), { duration: 0.15, restY: 0, onGone: gone });
    behaviour.finish();
    behaviour.dispose();
    behaviour.dispose();
    expect(gone).toHaveBeenCalledTimes(1);
  });

  it("delayed holds the inner behaviour back by its delay and carries the overshoot in", () => {
    const target = new Container();
    const inner = vanish(target, { duration: 0.1, restY: 0, onGone: () => undefined });
    const behaviour = delayed(0.1, inner);
    behaviour.update(0.05);
    expect(target.alpha).toBe(1);
    behaviour.update(0.07);
    expect(target.alpha).toBeLessThan(1);
    expect(behaviour.update(0.1)).toBe("done");
    expect(target.alpha).toBe(0);
  });

  it("ending runs onEnd after an inner behaviour that finished by itself", () => {
    const onEnd = vi.fn();
    const inner: Behaviour = {
      update: () => "done",
      finish: () => undefined,
      dispose: () => undefined,
    };
    const behaviour = ending(inner, onEnd);
    behaviour.update(0);
    expect(onEnd).not.toHaveBeenCalled();
    behaviour.dispose();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});
