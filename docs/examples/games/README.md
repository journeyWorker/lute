# Example games

Fourteen complete games written against Lute 0.21–0.28 as dogfood projects, each by an agent
playing a different kind of writer, and migrated to the current language. Each directory is its own
project (`lute.project.yaml`, schemas, scenes, lore, quests, plugins, `tests/`, `plays/`) with a
README: the premise, what it shows of the language with the file to look at, and how to run it.

CI checks every game with `lute check --deny-warnings --project <game>` and runs its tests and plays
(`lute test --project docs/examples` recurses into each one). Where a game means something a warning would
otherwise question, it says so in the spelling Lute provides for that intent, not with a
suppression.

New to Lute? Start with [`tea-hollin`](tea-hollin/) (the smallest, written the way the
getting-started guides teach). Coming from Ink or Yarn, read [`ledger`](ledger/). For scale, see
[`monster-league`](monster-league/).

See [Example games](../../example-games/example-games.gen.md#game-ashen-stair) in [`example-games.gen.md`](../../example-games/example-games.gen.md) (source: [`example-games.json`](../../example-games/example-games.json)).

Check and test one game:

```sh
lute check --deny-warnings --project docs/examples/games/<slug>
lute test --project docs/examples/games/<slug>
```
