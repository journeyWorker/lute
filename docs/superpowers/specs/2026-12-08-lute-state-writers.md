---
status: Draft
title: "Declared writers of a state path (#253) — spec delta draft"
---

# Declared writers of a state path (#253) — spec delta draft

This is a draft of a normative delta to the Lute language. The words **MUST**,
**MUST NOT**, **SHOULD** and **MAY** have their RFC 2119 meanings. The base is
`main` at `085ce54b` (the 0.53.2 line); every file this draft cites is the same
there as at the draft's first base, `ef3b00ce`. The delta adds one key to a
state declaration, one error, one advisory warning and new sites for an
existing code. It ships in **0.54.0** (a language minor); when it is accepted
it is folded into `docs/proposals/scenario-dsl/0.54.0.md` and this file
becomes `Implemented` or `Superseded`.

## 1. Problem

A project often has a state path that only a small, named set of units should
write: a decision only the answer choices may record, a counter only one scene
may bump, a flag only the epilogue may set. Nothing in the language says so
today (#253):

- `owner: engine` (dsl 0.22.0 §1.2) is all-or-nothing: every content write is
  `E-ENGINE-OWNED-WRITE`.
- `constraints:` (dsl 0.34.0 §5) has no kind about who writes a path.
- `into=` on an `owner: engine` path is `E-ENGINE-OWNED-WRITE` since 0.53.2 §2
  (#254, #257). Combining `owner: engine` with `into=` to mean "only the
  choices write it" is closed and stays closed.
- `lute impact --node state:X` lists the units that write a path since 0.53.2
  §4 (#251, #262), but nothing compares that list with an intent.

## 2. The rule

### 2.1 Declaration

A state declaration MAY carry `writers:`, a non-empty list of unit keys:

```yaml
state:
  run.accused:
    type: { enum: [nobody, cook, vicar, mabel, magpie] }
    default: nobody
    writers: [scene:garden]
```

- A unit key is spelled exactly as `lute impact` spells a node key, and names
  one of the four units that own writes: `scene:<id>`, `beat:<id>`,
  `entry:<id>` or `quest:<id>`. No other node kind and no pattern is legal.
- `writers:` applies to the declared path, to every member of a `per:`
  declaration, and to every field path of a record-typed declaration (the
  nearest declared ancestor decides, as it does for `owner: engine`).
- `writers:` and `owner: engine` on one declaration are `E-STATE-DECL`: an
  engine-owned path has no content writers.
- An empty list, a duplicate key, a key of another node kind, or a value that
  is not a list is `E-STATE-DECL`.
- A key that names no unit of the project is `E-STATE-DECL` in whole-project
  `lute check`, with a did-you-mean over the project's unit keys (distance ≤ 3,
  as `lute impact` suggests a state path). Single-document `lute check` cannot
  see the other units and does not report it.

### 2.2 What counts as a write

The check reads one write set: the `writes` edges of the semantic project
graph, each owned by its unit exactly as `lute impact`'s `writers` resolves it
(a shot or choice resolves up to its scene; a bundle beat, entry and quest own
their own writes). The write set MUST contain every content route that
changes a state path:

| Route | Owner |
|---|---|
| `::set{P …}` (`=`, `+=`, `-=`, `*=`) | the unit whose body holds it |
| `<choice into="P" value=…>` (dsl 0.6.0 §2) | the scene (or beat) holding the choice |
| A plugin directive whose manifest `writes` P | the unit holding the directive |
| A component body with `effects: true` that writes P | the unit holding the `::use` (or the `<beat use=…>`) |
| A reward of a `rewardKinds:` entry with `credits: P` (dsl 0.23.0 §8) | the quest that declares the reward |

The last row is new to the graph: `lute impact` does not record reward
credits as writes today. It MUST record them, so that `writers` in
`lute impact` and the check never disagree. This is the lesson of #254: a
write policy that one route can bypass is not a policy.

These are not content writes and are never checked: the declaration's
`default`, a `newRun: { state: … }` seed, the engine's own writes at runtime,
`engine:` steps of a play script, test mocks and saves.

### 2.3 The check

For every write of a path whose declaration has `writers:`, the checker MUST
report `E-STATE-WRITER` when the write's owner is not in the list. The error
anchors at the write (the `::set` span, the choice's `into=` attribute, the
directive, the `::use`, or the reward) and names the path, the owner and the
declared list:

```
./scenes/kitchen.lute:19:5: error [E-STATE-WRITER] `::set` writes `run.accused` from `scene:kitchen`; its declaration (world.schema.yaml:2) lets only `scene:garden` write it
```

- Single-document `lute check` reports it for the document's own units: a
  scene, beat, entry or quest document knows its own unit keys and folds the
  declaration through `uses:`. The language server therefore shows it while the
  author types.
- A component body is checked at each use site, with the host's unit as the
  owner; checking a component file on its own reports nothing.
- Whole-project `lute check` reports the same errors, once per write.

### 2.4 Unused writers

Whole-project `lute check` MUST report the advisory `W-STATE-WRITER-UNUSED`
for a listed unit that has no write of the declared path (or of any member or
field it covers). The warning anchors at the key in the `writers:` list. A
stale list is the failure mode a comment has; the warning keeps the
declaration true in both directions.

### 2.5 Interactions

- **`owner: engine`.** Unchanged. Content writes stay `E-ENGINE-OWNED-WRITE`,
  `into=` included (0.53.2 §2). `writers:` is the one way to let choices, and
  only them, write a path.
- **Reserved paths.** `app.*`, `quest.<id>.*`, `entry.*`, `prev.*`, `clock.*`,
  `scene.choices.*`, `scene.visited.*` and `occasion.*` keep their own codes;
  they are not declarable, so they cannot carry `writers:`.
- **Capability permissions** (plugin-system 0.0.6). Independent and
  conjunctive: `permissions.stateWrites` decides which paths a profile may
  write at all, `writers:` which units own a path. A write must pass both.
- **Order of checks.** Declared-path checks run first (`E-UNDECLARED`,
  `E-INTO-UNDECLARED`, `E-ENGINE-OWNED-WRITE` keep their own reports); a write
  that fails one of them is not also `E-STATE-WRITER`.

## 3. Diagnostics

| Code | Severity | Where | Meaning |
|---|---|---|---|
| `E-STATE-WRITER` | error | single-document and whole-project `check` | A write of a path whose declaration has `writers:` comes from a unit not in the list. New. |
| `W-STATE-WRITER-UNUSED` | warning | whole-project `check`, `lute lint` | A unit listed in `writers:` writes nothing the declaration covers. New. |
| `E-STATE-DECL` | error | schema load; unknown keys in whole-project `check` | `writers:` malformed, combined with `owner: engine`, or naming no unit. New sites of an existing code. |

All three are entered in the diagnostics registry (`lute explain`) and the
diagnostics reference pages (English and Korean).

## 4. Tooling

- **`lute impact --node state:<path>`.** `writers` gains the reward-credit
  owners (§2.2). For a path whose declaration has `writers:`, the human output
  prints a `declared writers` line, and `--json` adds a top-level
  `declaredWriters` array of unit keys, omitted otherwise. The envelope id stays
  `0.43.0.impact`; the change is additive. On a project that checks clean,
  every key in `writers` is in `declaredWriters`.
- **`lute context`** lists `writers:` beside `owner: engine` for each declared
  path.
- **Language server.** Hover on a state path shows its declared writers;
  completion inside a `writers:` list offers the project's unit keys.

## 5. IR, schemas and versions

- `writers:` is checker data. It MUST NOT enter the IR (`stateEntry` keeps
  `owner` only), the capability snapshot or any stamp: adding or removing a
  `writers:` list leaves every compiled artifact byte-identical.
- The project-schema JSON Schema documents the new key next to `owner`.
- Version axes follow the release that carries the delta; the delta itself
  changes no IR, event, snapshot or player-binding shape.

## 6. Decisions

| # | Decision | Rejected alternatives and why |
|---|---|---|
| A1 | Declare writers on the state declaration (`writers:`). | **A `constraints:` kind `writesOnlyBy`** (issue option 1): constraints run only in whole-project `check` and `lute constraints`, never in single-document `check` or the language server, so the author learns late; it splits one concept, who may write a path, across the schema (`owner: engine`) and the manifest; and a constraint has `holds`/`violated`/`unknown` verdicts and a `severity` knob, while this rule is a syntactic fact that is never `unknown` and should never be a warning. **A writer-side declaration** (each unit lists the paths it writes, as an ECS system declares `ResMut<T>`): it restricts nothing, since a new unit can declare itself. **A profile ceiling** (`permissions.stateWrites`): its grain is a profile, not a unit. |
| A2 | A new key, not a list under `owner:` (issue option 2). | `owner` is in the IR (`stateEntry.owner`, `enum: [engine]`) and tells an engine that it writes the path. A list there changes an IR type and mixes "the engine writes it" with "these units write it". |
| A3 | `E-STATE-WRITER` is an error. | **A warning** (issue option 3, `W-STATE-WRITE-ELSEWHERE`): an ownership rule the author declared and the checker only advises on is a comment with extra steps; `E-ENGINE-OWNED-WRITE`, the existing write policy, is an error. |
| A4 | One write set, the one `lute impact` reads, with reward credits added. | A separate scan for the check: two lists of write routes drift, and #254 was exactly a route one list missed. |
| A5 | Unit keys, no patterns. | Glob keys (`scene:ending.*`): no use case yet; they can be added later without changing the meaning of a plain key. |
| A6 | `W-STATE-WRITER-UNUSED` for listed units that write nothing. | No check: the list rots the way the comment it replaces did. |

The vocabulary is the one `lute impact` already uses: `writers` for the units
that write a path, node keys for units.

## 7. Prior art

Narrative languages separate constants from variables and stop there: ink's
`CONST` ([ink, Writing with ink §3.6](https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md)),
Ren'Py's `define` versus `default`
([Ren'Py, Python statements](https://www.renpy.org/doc/html/python.html#define-statement)),
Yarn Spinner's read-only smart variables
([Yarn Spinner, Smart Variables](https://docs.yarnspinner.dev/write-yarn-scripts/scripting-fundamentals/smart-variables)).
None names the writers of a mutable variable. The convention for that comes
from programming languages and databases, and it is declaration-site:

- Eiffel's selective export lists, on the feature, the client classes that may
  call it (`feature {A, B}`; [ECMA-367 §8.7, Clients and exports](https://www.ecma-international.org/wp-content/uploads/ECMA-367_2nd_edition_june_2006.pdf)).
  `writers:` is the same shape: the declaration lists its permitted clients.
- Rust's `pub(in path)` restricts an item to named modules
  ([Rust Reference, Visibility and privacy](https://doc.rust-lang.org/reference/visibility-and-privacy.html)).
- SQL grants column-level `UPDATE` to named roles
  ([PostgreSQL, GRANT](https://www.postgresql.org/docs/current/sql-grant.html)).
- ECS frameworks declare access on the writer instead (Bevy's
  [`ResMut`](https://docs.rs/bevy/latest/bevy/ecs/system/struct.ResMut.html)),
  to schedule systems, not to restrict them; that direction is rejected in A1.

## 8. Acceptance scenarios

All on `docs/examples/games/tea-hollin`. Content is named by scene, choice id
and `code=`, which outlive line numbers. The game already has the case #253
describes: `run.accused` records the accusation, and only the three `into=`
choices of the garden's `accuse` branch (`accuseCook`, `accuseVicar`,
`accuseMagpie`) should write it.

1. **The declaration holds.** The `run.accused` declaration in
   `world.schema.yaml` gains `writers: [scene:garden]`. `lute check
   --deny-warnings --project docs/examples/games/tea-hollin` passes, and
   `lute test --project docs/examples/games/tea-hollin` passes its 7 tests
   and 3 plays.
2. **A stray `::set` is caught.** Inside the kitchen's `scullery` choice (hub
   `askCook`) add `::set{run.accused = 'cook'}`. Both `lute check
   docs/examples/games/tea-hollin/scenes/kitchen.lute` and the whole-project
   check report exactly one `E-STATE-WRITER` at that `::set`, naming
   `scene:kitchen` and `scene:garden`.
3. **A stray `into=` is caught.** Give the parlour's `sugarBowl` choice
   (branch `firstLook`) `into="run.accused" value="mabel"`: one
   `E-STATE-WRITER` at that choice, naming `scene:parlour`.
4. **The engine-owned dead end stays dead.** Add `owner: engine` to the same
   declaration: `E-STATE-DECL` at the declaration; the garden's `into=`
   writes stay `E-ENGINE-OWNED-WRITE`, not `E-STATE-WRITER`.
5. **A bad key is caught.** `writers: [scene:gardn]`: whole-project `check`
   reports `E-STATE-DECL` with "did you mean `scene:garden`?".
6. **A stale key is caught.** `writers: [scene:garden, scene:parlour]`:
   whole-project `check` reports the warning `W-STATE-WRITER-UNUSED` at
   `scene:parlour`, and `--deny-warnings` fails.
7. **`impact` agrees.** `lute impact --project docs/examples/games/tea-hollin
   --node state:run.accused --json` has `writers` with the single key
   `scene:garden` and `declaredWriters: ["scene:garden"]`.
8. **No artifact changes.** `lute compile` of the project gives byte-identical
   artifacts with and without the `writers:` line.
9. **Reward credits are writers.** In a fixture with a `rewardKinds:` entry
   `credits: run.gold` and `writers: [scene:shop]` on `run.gold`, a quest that
   grants that reward is `E-STATE-WRITER` at the reward, and `lute impact
   --node state:run.gold` lists the quest among `writers`.
10. **Every other project is unchanged.** `lute check --deny-warnings
    --project <game>` still passes for each of the 14 games under
    `docs/examples/games` (tea-hollin with its new declaration; the other 13
    declare no `writers:`), and `lute test --project docs/examples` stays
    green.

## 9. Breaking changes and migration

| Class | Change | Migration |
|---|---|---|
| Syntax | A state declaration MAY carry `writers:`. | None: a project that does not use it is unchanged. |
| Diagnostics | `E-STATE-WRITER`, `W-STATE-WRITER-UNUSED`, new `E-STATE-DECL` sites. | Fire only on projects that declare `writers:`. |
| CLI | `lute impact`: reward credits in `writers`; optional `declaredWriters`. | Additive. |
| Release | Both deltas ship in 0.54.0. | None. |

There are no IR, Plugin, Runtime or Identity rows.

## 10. Open items and out of scope

The owner's answers to the review round are recorded here; an item with no
answer yet says so.

- **`W-STATE-WRITER-UNUSED`.** Decided: keep it, as a warning. A listed
  writer that never writes is a stale declaration.
- **Release.** Decided: 0.54.0.
- **Language of the briefs and specs.** Decided: English.
- **Projects held to the rule.** Decided: the 14 games under
  `docs/examples/games` pass `lute check --deny-warnings`, and `lute test
  --project docs/examples` stays green (§8 scenario 10).
- **Relations.** Decided: later, as its own delta. The same restriction for
  facts (`writers:` on a relation declaration, checked against `::assert` and
  `::retract`) would use the same key.
- **Per-member writers.** Out of scope: a `per:` declaration has one list for
  all members.
- **Patterns.** Out of scope; see A5.
- **Approval.** Open: the brief `state-writers` is approved by the project
  owner through canon; implementation waits for it.
