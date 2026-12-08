# Declared writers of a state path

Source: docs/superpowers/specs/2026-12-08-lute-state-writers.md

## Intent

A Lute project cannot say that only certain scenes, beats, entries or quests may write a state path (issue #253). The only write restriction is `owner: engine`, which forbids every content write, so a decision that only the answer choices should record is guarded by a comment, and a stray `::set` from any other beat passes `lute check --deny-warnings`.

## Desired outcome

A state declaration lists the units allowed to write it with `writers:`. ==**The checker reports every write from any other unit as `E-STATE-WRITER`, in single-document `lute check`, in whole-project `lute check` and in the language server.**== Every content route that writes a path counts: `::set`, `into=`, plugin effect directives, component bodies with effects and reward credits. `lute impact` lists the same writers and the declared list. Projects that do not use `writers:` check and compile exactly as before.

## User flow

1. F1 The project lead sees a state path that only some units should write → adds `writers: [<unit keys>]` to its declaration → whole-project `lute check` passes, and the compiled artifacts are byte-identical to before.
2. F2 An author sees nothing that stops a write from another unit → writes the path from a unit not in the list, by `::set`, `into=`, an effect directive, a component with effects or a reward credit → `lute check` and the language server show `E-STATE-WRITER` at that write, naming the unit and the declared list.
3. F3 The project lead sees a declaration that cannot hold → combines `writers:` with `owner: engine`, leaves the list empty, or names a unit that does not exist → `lute check` reports `E-STATE-DECL`, with a did-you-mean for an unknown key.
4. F4 The project lead sees a list that no longer matches the content → keeps a unit in `writers:` after it stopped writing the path → whole-project `lute check` reports `W-STATE-WRITER-UNUSED` at that key.
5. F5 A reviewer sees a path and asks who writes it → runs `lute impact --node state:<path>` → the report lists the writing units, reward-credit quests included, and the declared writers.

## Step detail

### F1 Declare the writers

- A unit key is spelled as `lute impact` spells a node key: `scene:<id>`, `beat:<id>`, `entry:<id>` or `quest:<id>`. No other kind and no pattern.
- The list covers the declared path, every member of a `per:` declaration and every field of a record-typed declaration.
- `writers:` never enters the IR, the capability snapshot or a stamp.
- The default, a `newRun` seed, engine writes, play `engine:` steps, test mocks and saves are not content writes and are never checked.

### F2 A write from an unlisted unit

- The check reads the write set of the semantic project graph, the one `lute impact` reads, with each write owned by its unit (a shot or choice resolves to its scene).
- A component body is checked at each use site with the host unit as the owner.
- A write already reported as `E-UNDECLARED`, `E-INTO-UNDECLARED` or `E-ENGINE-OWNED-WRITE` is not also `E-STATE-WRITER`.
- Capability permissions (`permissions.stateWrites`) still apply; a write must pass both.

### F3 A malformed declaration

- `writers:` with `owner: engine`, an empty list, a duplicate key, a key of another node kind, or a non-list value is `E-STATE-DECL` when the schema loads.
- A key that names no unit is `E-STATE-DECL` in whole-project `lute check` only, with a did-you-mean (distance up to 3).
- `into=` on an `owner: engine` path stays `E-ENGINE-OWNED-WRITE`; `writers:` is the one way to let only choices write a path.

### F4 A stale list

- A listed unit that writes nothing the declaration covers is the advisory `W-STATE-WRITER-UNUSED`, anchored at its key, in whole-project `lute check` and `lute lint`.

### F5 Who writes the path

- `writers` in `lute impact` gains the quests that declare a reward whose kind `credits:` the path.
- For a path with `writers:`, the human output prints a `declared writers` line and `--json` adds `declaredWriters`. The envelope id stays `0.43.0.impact`.
- `lute context` lists `writers:` beside `owner: engine`; hover on a state path shows the declared writers.

## Acceptance

All on `docs/examples/games/tea-hollin`, whose `run.accused` is written only by the three `into=` choices in `scenes/garden.lute` (lines 14, 17 and 20).

- F1: with `writers: [scene:garden]` on `run.accused` (`world.schema.yaml` line 2), `lute check --deny-warnings --project docs/examples/games/tea-hollin` passes, `lute test` passes its 7 tests and 3 plays, and `lute compile` output is byte-identical with and without the line. The other 13 games still pass `lute check --deny-warnings`.
- F2: `::set{run.accused = 'cook'}` added inside the `scullery` choice of `scenes/kitchen.lute` gives exactly one `E-STATE-WRITER` at that line, naming `scene:kitchen`, in both single-document and whole-project `check`. `into="run.accused" value="mabel"` on the `sugarBowl` choice of `scenes/parlour.lute` gives one `E-STATE-WRITER` at that choice. Failure path covered: a reward of a kind with `credits: run.gold` granted by a quest not in `writers: [scene:shop]` gives `E-STATE-WRITER` at the reward.
- F3: `owner: engine` added to the declaration gives `E-STATE-DECL`, and the garden's `into=` writes stay `E-ENGINE-OWNED-WRITE`. `writers: [scene:gardn]` gives `E-STATE-DECL` with "did you mean `scene:garden`?".
- F4: `writers: [scene:garden, scene:parlour]` gives `W-STATE-WRITER-UNUSED` at `scene:parlour`.
- F5: `lute impact --project docs/examples/games/tea-hollin --node state:run.accused --json` has `writers` with only `scene:garden` and `declaredWriters: ["scene:garden"]`.

## Questions and assumptions

- Assumption: the brief is in English, the language of the repository's documents, issues and pull requests; the request was in Korean. Confirm or name another language.
- Assumption: the delta ships in the next minor release; its number is the owner's call.
- Question: should relations get the same key (`writers:` on a relation, checked against `::assert` and `::retract`) in this release or a later one? This brief assumes later.
- Question: is `W-STATE-WRITER-UNUSED` wanted, or should a stale list stay silent? This brief assumes the warning.
- Question: the brief brought to this design says 17 example projects must keep passing `lute check --deny-warnings`; the repository's game gate runs 14 games under `docs/examples/games`. This brief uses 14.

## Out of scope

- Writers for relations and facts.
- Different writer lists for members of one `per:` declaration.
- Patterns in unit keys.
- Any IR, event, snapshot or player-binding change.
