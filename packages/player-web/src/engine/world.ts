import { Context, Deferred, Effect, Layer, Stream } from "effect";
import type { Container } from "pixi.js";
import type { Behaviour, Running, WorldShape } from "./types.js";
import { PixiApp } from "./app.js";

const complete = (entry: Running): void => {
  Effect.runSync(Deferred.succeed(entry.done, undefined));
};

/** The scene behaviour scheduler. */
export class World extends Context.Service<World, WorldShape>()("Lute.Web.World") {
  /** Build a world and run it from the Pixi application ticker. */
  static readonly layer = Layer.effect(
    World,
    Effect.gen(function* () {
      const pixi = yield* PixiApp;
      const entries: Running[] = [];
      const takeMatching = (target: Container | undefined): Running[] | undefined => {
        let taken: Running[] | undefined;
        let index = entries.length - 1;
        while (index >= 0) {
          const entry = entries[index];
          if (entry === undefined) {
            index -= 1;
            continue;
          }
          if (target === undefined || entry.target === target) {
            const last = entries.pop();
            if (last !== undefined && index < entries.length) entries[index] = last;
            if (taken === undefined) taken = [entry];
            else taken.push(entry);
          }
          index -= 1;
        }
        return taken;
      };
      const world: WorldShape = {
        run: (target: Container, behaviour: Behaviour) => {
          const done = Deferred.makeUnsafe<void>();
          entries.push({ target, behaviour, done });
          return Deferred.await(done);
        },
        finishAll: (target) =>
          Effect.sync(() => {
            const taken = takeMatching(target);
            if (taken === undefined) return;
            for (const entry of taken) {
              if (!entry.target.destroyed) entry.behaviour.finish();
              entry.behaviour.dispose();
              complete(entry);
            }
          }),
        cancel: (target) =>
          Effect.sync(() => {
            const taken = takeMatching(target);
            if (taken === undefined) return;
            for (const entry of taken) {
              entry.behaviour.dispose();
              complete(entry);
            }
          }),
        size: Effect.sync(() => entries.length),
      };
      const ticker = Stream.runForEach(pixi.frames, (dt) =>
        Effect.sync(() => {
          let completed: Running[] | undefined;
          let index = entries.length - 1;
          while (index >= 0) {
            const entry = entries[index];
            if (entry === undefined) {
              index -= 1;
              continue;
            }
            // A behaviour on something already destroyed (an actor removed while it
            // was still arriving, say) has nothing left to move: it ends here
            // instead of throwing and stopping the world for everything else.
            if (entry.target.destroyed || entry.behaviour.update(dt) === "done") {
              const last = entries.pop();
              if (last !== undefined && index < entries.length) entries[index] = last;
              if (completed === undefined) completed = [entry];
              else completed.push(entry);
            }
            index -= 1;
          }
          // Dispose and resume waiters only after `entries` is consistent: a
          // waiter or `onEnd` callback may synchronously cancel or launch
          // behaviours on this same world.
          if (completed === undefined) return;
          for (const entry of completed) {
            entry.behaviour.dispose();
            complete(entry);
          }
        }),
      );
      yield* Effect.forkScoped(ticker);
      return world;
    }),
  );
}
