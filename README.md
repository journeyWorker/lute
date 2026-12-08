# Lute

Lute is a scenario-authoring language and toolchain for branching game narrative, including
visual-novel episodes, quests, and the conditions and rewards that tie them together. Authored
`.lute` documents compile to flat engine command records plus CEL condition strings. The language
is **total**, not Turing-complete, so authored scripts remain statically checkable and reduce to
replayable data.

If you are new to Lute and want to write a scene right away, skip the spec stack and start with
[**Write your first Lute scene**](docs/getting-started-first-scene.md). That linear tutorial builds
one small scene from an empty file while running `lute` at every step.

## Install

The toolchain ships on npm as [`@lute-lang/lute`](https://www.npmjs.com/package/@lute-lang/lute):

```sh
bun add -g @lute-lang/lute     # or: npm i -g @lute-lang/lute
lute check scene.lute
bunx @lute-lang/lute check scene.lute   # no install
```

Building from source instead: `cargo install --path crates/lute-cli --path crates/lute-lsp`.

The website (landing, guides, language reference, CLI, and Player docs in en and
한국어) lives in [`packages/website`](packages/website) (Astro Starlight, deployed via Vercel).
The published player libraries are [`@lute-lang/player`](packages/player) and
[`@lute-lang/player-web`](packages/player-web).

## The CLI surface

```sh
lute init my-project           # scaffold project + starter scene + mock (--template beats: occasions, beats, plays, tests)
lute new quest the-hunt        # scaffold one document (scene | quest | lore | schema; scene --occasion <occasion> writes a beat)
lute check scene.lute          # static validation of one document
lute check --project .           # every document + project-wide passes (quest ids, connectivity, fact guards)
lute lint .                    # advisory L-* findings governed by lute.lint.yaml
lute trace scene.lute --mock m.yaml   # preview SOURCE behaviour, every decision explained
lute compile scene.lute -o out.json   # JSON artifact (`compile --project <dir> -o <dir>` for a whole project + index)
lute run out.json --mock m.yaml       # reference runtime over the ARTIFACT an engine consumes
lute lore --project my-project           # world-narrative map: lore entries by target/series, facts revealed
lute play --project my-project --script p.play.yaml   # raise occasions + engine writes, see every beat's verdict + the winner
lute test my-project/tests --project my-project   # execute declared scenario and play expectations
lute beats --project my-project          # beat eligibility, ordering, and coverage report
lute tag .                     # stamp stable content-line codes for localization and voice assets
lute impact --project . --node fact:felled(regent)   # reverse dependency closure (0.36.6)
lute constraints --project .                  # manifest invariants (0.36.6)
lute calendar --project my-project --axis run.day=1..7 --axis run.slot=morning,night   # who answers in every cell
lute loc export --project . --format csv # localization round trip (+ import, word-count report)
lute scenario --project .                # read-only graph / reachability / envelope reporting (+ `knowledge`: fact producers)
lute context scene.lute        # project-resolved authoring surface
lute fmt .                     # canonical, lossless source formatting (0.36.6)
lute diff before after         # semantic revision diff (0.36.6)
lute patch patch.json --project .        # atomic revision-checked edit (0.36.6)
lute doctor                    # diagnose local toolchain + project setup
lute version                   # the three independent version axes
```

## Documents by role

Each document owns one role. Read the entry that matches your task.

| If you are… | Normative spec (source of truth) | Overview / rationale |
|---|---|---|
| **writing `.lute` scenarios** | Base [`0.1.0`](docs/proposals/scenario-dsl/0.1.0.md) plus per-release deltas through the current tip [`0.53.2`](docs/proposals/scenario-dsl/0.53.2.md) (names as written, paths like JavaScript: every name a condition reaches is letters, digits, `_` or `-`, not starting with `-`, and a name that is not an identifier is written in a condition as a quoted index, `quest["zero-coke-001"].state`, or a quoted fact argument, `holds('at', ["lab-b2"])`; only a name read bare as `@name` stays an identifier). [`docs/versioning.md`](docs/versioning.md) lists every release and what each axis earned. | Worked examples below; [`architecture.md`](docs/architecture.md) |
| **writing scenarios, fast** (one page to keep open: every construct, CLI, diagnostics, gotchas) | Versioned spec stack above | Website [Cheatsheet](https://lute-lang.vercel.app/reference/cheatsheet/) (every snippet is compile-checked in CI) |
| **authoring quests** (lifecycle, objectives, subquests, rewards) | • [`0.2.0`](docs/proposals/scenario-dsl/0.2.0.md) §6 (quest kind, objectives, lifecycle events)<br>• [`0.14.0`](docs/proposals/scenario-dsl/0.14.0.md) (subquests)<br>• [`0.16.0`](docs/proposals/scenario-dsl/0.16.0.md) (`<reward/>`)<br>• [`0.24.0`](docs/proposals/scenario-dsl/0.24.0.md) §2 (`activate="accept"`, `complete="any"`, `by=` / `until=` deadlines, `failedBy`)<br>• [`0.25.0`](docs/proposals/scenario-dsl/0.25.0.md) §§4–5 (subquest and `start` graph anchors, `accept="external"`)<br>• [`0.27.0`](docs/proposals/scenario-dsl/0.27.0.md) §5 (`rearm=`, `tier="season:<name>"`)<br>• [`0.28.0`](docs/proposals/scenario-dsl/0.28.0.md) §§5–6 (`follows=`, `outcome=`, `visibleWhen=`, `failedBy: subquest`) | [`runtime/quest-lifecycle.md`](docs/runtime/quest-lifecycle.md) |
| **authoring lore** (item descriptions, found notes, codex pages, barks) | [`0.19.0`](docs/proposals/scenario-dsl/0.19.0.md) (`kind: lore`, `<entry>`, `entry.<id>.read`, document bundles) and [`0.23.0`](docs/proposals/scenario-dsl/0.23.0.md) §4 (`<beat>` bundles) | [`runtime/lore-entries.md`](docs/runtime/lore-entries.md) |
| **writing a plugin** (directives, state, providers, bridge, `stampAttrs`, `rewardKinds`, `occasions`) | [`proposals/plugin-system/0.0.1.md`](docs/proposals/plugin-system/0.0.1.md) (manifest YAML schemas and resolution), deltas [`0.0.2`](docs/proposals/plugin-system/0.0.2.md)–[`0.0.7`](docs/proposals/plugin-system/0.0.7.md), and [`0.21.0`](docs/proposals/scenario-dsl/0.21.0.md) §2 (`occasions:` export) | [`plugin-system.md`](docs/plugin-system.md) |
| **building an engine** (consuming the execution IR) | [`docs/runtime/`](docs/runtime) (execution model, semantic negotiation, quest and state lifecycle, timeline, CEL and facts, bridge, lore, beats), [`schemas/lute-ir-0.53.schema.json`](schemas/lute-ir-0.53.schema.json), `lute.engine.yaml` matrices, and [`conformance/`](conformance) fixtures | [`architecture.md`](docs/architecture.md) |
| **building the compiler / checker / LSP** | Proposals above | [`architecture.md`](docs/architecture.md) (two-tier AST, auto-injection, `check()` core, LSP) |
| **reasoning about run / user / app state** | [`0.1.0`](docs/proposals/scenario-dsl/0.1.0.md) §9 (scalar tiers), [`0.3.0`](docs/proposals/scenario-dsl/0.3.0.md) (relational facts and Datalog), and [`0.20.0`](docs/proposals/scenario-dsl/0.20.0.md) (`check --project` fact-guard proofs) | [`state-model-design.md`](docs/proposals/scenario-dsl/state-model-design.md) |
| **authoring characters** (label, costume, `???` reveal, voice) | [`proposals/character-cast/0.0.1.md`](docs/proposals/character-cast/0.0.1.md) (cast contract) | [`character-cast/design.md`](docs/proposals/character-cast/design.md) |
| **choosing story beats / running `lute play`** | • [`0.21.0`](docs/proposals/scenario-dsl/0.21.0.md): occasions, scene and entry beats (`on` / `target` / `when` / `priority` / `once`), selection order, and `lute play`'s script and transcript<br>• [`0.22.0`](docs/proposals/scenario-dsl/0.22.0.md): `engine:` steps, save seeds, `expect:` assertions, run boundaries, occasion target domains<br>• [`0.23.0`](docs/proposals/scenario-dsl/0.23.0.md): `lute beats` / `lute calendar` overviews, `select: sequence`, `also`, bundle beats<br>• [`0.24.0`](docs/proposals/scenario-dsl/0.24.0.md): a declared clock, `once: day` / `once: slot`, `advance:` / `include:` steps, `judge: before`, `bridges:` answers<br>• [`0.25.0`](docs/proposals/scenario-dsl/0.25.0.md): `share` keys spent together, bundle `<beat after=…>` edges, bridge answers that omit unread fields<br>• [`0.26.0`](docs/proposals/scenario-dsl/0.26.0.md) §§5, 7: `target="kind:<kind>"` beats, `::next` followed by trace/test, `eligible:` for an ineligible beat, `advance: { to: … }`<br>• [`0.27.0`](docs/proposals/scenario-dsl/0.27.0.md) §§3–6, 8: `for="kind:<kind>"`, occasion `payload:`, `raisedWhen:` gates, `terminal:`, a finite clock, `once: week`, `seasons:`, `rearm=`, `spentBy:`, beat templates, the manifest's `sequence:`<br>• [`0.28.0`](docs/proposals/scenario-dsl/0.28.0.md) §§2–6: the manifest's `chapters:`, a latching `spentBy`, `select: sequence` judged at each turn, `expect.end`, `outsideRun:` occasions<br>• [`0.29.0`](docs/proposals/scenario-dsl/0.29.0.md) §§3–5: `W-CHAPTER-STALL` only for a chain, `lute new scene --occasion` writing `on:`, the `terminal:` long form `{ when, persists: true }` | [`runtime/beats-and-occasions.md`](docs/runtime/beats-and-occasions.md); the website's [Playing a story](https://lute-lang.vercel.app/tooling/play/) |
| **configuring lints** | [`specs/2026-08-26-lute-lint-system-design.md`](docs/superpowers/specs/2026-08-26-lute-lint-system-design.md) (`lute.lint.yaml`, rule levels, project-local `custom:` rules) | [`docs/linting.md`](docs/linting.md) |

Worked examples:

- [`docs/examples/games/`](docs/examples/games): fourteen complete games (a detective mystery,
  a roguelike, an otome dating sim, a creature collector, a live-service gacha, and more). Each
  directory has a README explaining what it shows of the language and how to run it, and CI checks
  every game with `lute check --deny-warnings --project <dir>`.
- [`docs/examples/haven/`](docs/examples/haven): a complete small project with scenes, quests, lore
  entries, a shared world schema, and a component.
- [`docs/examples/marina-s01ep02.lute`](docs/examples/marina-s01ep02.lute): a linear episode
  faithful to a real catalog episode; comments, `::camera`, a multi-track `<timeline>`, and a
  `<branch>`/`<match>`/state callback.
- [`docs/examples/quest-grove.lute`](docs/examples/quest-grove.lute): a quest with objectives,
  lifecycle handlers, and declarative rewards on both completion and failure.
- [`docs/examples/arcia-project/date-minigame.lute`](docs/examples/arcia-project/date-minigame.lute):
  a plugin-system demo with a `profile`, scene-local plugin options, a `::minigame` bridge, and a
  `<match>` on its declared result slot.

**Normative specs** (the strict contract) live under [`docs/proposals/`](docs/proposals) and
[`docs/runtime/`](docs/runtime); the **architecture & rationale** docs
([`docs/architecture.md`](docs/architecture.md), [`docs/plugin-system.md`](docs/plugin-system.md),
and the state-model rationale) are the human-facing companions that explain how it is built and why.

## Core ideas

- **Fixed grammar, typed capabilities.** Plugins add directive vocabulary, state shapes, providers,
  bridge signatures, reward kinds, and diagnostics, never arbitrary grammar (see
  [`docs/plugin-system.md`](docs/plugin-system.md)).
- **Conditions and rewards are declarations, not code.** A quest's `start`/`fail`, an objective's
  `done`, and a `<reward/>` are checked data: reachability, satisfiability, and vocabulary are
  verified at build time, and the compiled artifact carries them for journals and balancing.
- **Profiles select capability sets.** A root-level `profile` selects the active environment for a
  document; the reserved `global` profile is inherited by every other profile.
- **Plugins are configured by id.** `plugins.<pluginId>` activates a plugin and carries its typed
  options. There is no `plugins.use` list.
- **Bridge calls are typed directives.** Runtime systems such as minigames or app surfaces are
  invoked through declared bridge capabilities that write declared state. Story logic observes
  state, not arbitrary tool-call output.
- **Comments use `/* ... */`** in the body (frontmatter uses YAML `#`). Body comments may be
  standalone, inline, trailing, or multi-line; they are stripped before classification and ignored
  inside quoted strings.

## Syntax sketch

A scene showing identity, staging, dialogue, and a guarded branch (the `::minigame` bridge and its
`profile` come from the [`arcia-project`](docs/examples/arcia-project) plugin project rather than
from the core language):

```lute
---
kind: scene
id: marina.s01ep05
luteVersion: "0.53.2"
profile: date-minigame
extra:
  arc: main
---

## The service {#service}
::minigame{kind="rhythm" id="marina_service_01" resultKey="service01" sync="true"}

<match subject="scene.minigame.service01.rank">
  <when is="gold">
    @marina{code="0030" emotion="delighted" variant="1"}: Wonderful! A perfect service!
  </when>
  <otherwise>
    @marina{code="0050" emotion="shy" variant="0"}: Shall we try once more? The rhythm takes practice.
  </otherwise>
</match>
```

A quest declaring conditions and rewards as data (`inParty` and `ownsItem` are project-declared
relations; `findHalsin` is a sibling quest in the same project):

```lute
<quest id="hunt" title="The Hunt" start="holds('inParty', ['shadowheart'])" fail="run.dawnBroke">
  <reward id="huntXp" kind="XP" amount="300"/>
  <reward kind="SHARD" amount="1..5" when="run.bonusMet"/>
  <reward kind="SHARD" amount="2" outcome="failed"/>
  <objective id="track" done="count('ownsItem', ['tracks']) >= 3">
    <reward kind="GOLD" amount="10"/>
  </objective>
  <objective id="freeHalsin" quest="findHalsin"/>
  <on event="questComplete">
    @narrator: The First Druid drew a slow breath. "You have my thanks."
  </on>
</quest>
```

## Play a story

A scene or lore entry becomes a **beat** by naming the **occasion** it answers (an engine moment
such as a hub visit or talking to an NPC), along with a `when` condition, a `priority`, and a
repetition policy (`once: run`, `user`, or `false`). `lute play` walks a scripted sequence of
raised occasions through the whole project:

```yaml
# plays/tenth-run.play.yaml
state: { user.runs: 10 }
steps:
  - occasion: townVisit
    expect: { winner: town.welcome }
  - occasion: talk
    target: npc.achilles
  - engine:                # what the engine owns: state, facts, reserved relations
      state: { run.outcome: fell, user.runs: { add: 1 } }
  - newRun: true
  - occasion: inbox
    pick: megNote          # a `select: all` occasion: the beat the player takes
choose:
  gift: accept
expect:
  quests: { tenthRun: complete }
```

```sh
lute play --project my-project --script plays/tenth-run.play.yaml
lute play --project my-project --script plays/tenth-run.play.yaml --json
lute test --project my-project       # runs every play that carries an expect:, beside *.test.yaml
```

For each step, `lute play` lists every candidate beat with its verdict (`once`, `after:`, `when`).
It selects the winner by highest priority and then project order, presents that beat through the
same reference runner as `lute run`, and advances every quest lifecycle so later `when` conditions
over `quest.*` and `after: completed(...)` see real progress.

An `engine:` step writes engine-owned state directly so the harness needs no fake-engine content.
A script can start from a save (`visited:`, `presented:`, `quests:`, `entriesRead:`), and
`expect:` turns a play into a test. Each `newRun` resets `run.*` state, `once: run` spending, and
`<quest tier="run">` quests while preserving the previous run's final values in `prev.run.*`.

To inspect the full schedule at once, run `lute beats` for each occasion's ladder or
`lute calendar` for the winner in every cell of a state grid (such as a day by slot week). See
[Playing a story](https://lute-lang.vercel.app/tooling/play/) for the script format, exit codes,
and transcript shapes, and [`docs/runtime/beats-and-occasions.md`](docs/runtime/beats-and-occasions.md)
for the engine contract. Run `lute init --template beats` to scaffold a project where these flows
pass out of the box.

## Editor support

The `lute-lsp` stdio language server provides diagnostics, hover, completion, go-to-definition,
references, folding, symbols, and highlighting for `.lute` files, paired with a thin client per
editor. Installing `@lute-lang/lute` installs `lute-lsp` alongside `lute`. Clients for
**VS Code**, **Neovim**, and the **Oh My Pi** harness live under [`editors/`](editors) (see
[`editors/README.md`](editors/README.md)).

- **VS Code:** [`editors/vscode/`](editors/vscode) (extension and TextMate grammar).
- **Neovim:** [`editors/nvim/`](editors/nvim) (filetype, LSP autostart, and tree-sitter).
- **Oh My Pi:** [`.omp/lsp.json`](.omp/lsp.json) auto-detects `lute-lsp` for `.lute`.

## CI gates

Pull requests that touch the Rust workspace run a public-API gate alongside the
other test jobs. It builds rustdoc with `--no-deps` for every workspace library
crate at the merge base and at the pull-request revision, then compares each
crate's `all.html` item list. Removed public items fail the gate unless the
pull request has the `api-change` label. The job reads the label when it runs,
so after adding the label, re-run the `public Rust API` job.

The gate compares item paths only. It does not see changed signatures, struct
fields that become private, or changed enum variants. A green run means no
public item disappeared, not that the API is unchanged.

To run the same check locally (the default base is the merge base with
`origin/main`):

```sh
python3 scripts/check-public-api.py
```

Pass `--base <git-ref>` to compare against a specific release, or
`--allow-removals` when reviewing an intentional breaking API change.

## Status

Lute's status splits along three independent axes, held aligned at one visible number per
release (see [`docs/versioning.md`](docs/versioning.md) for the full policy and per-release
history):

- **Language: implemented at 0.53.2.** The normative surface is the versioned spec stack: the [`0.1.0`](docs/proposals/scenario-dsl/0.1.0.md) base plus every delta through [`0.53.2`](docs/proposals/scenario-dsl/0.53.2.md). Release `0.37.0` cleaned up the surface syntax with `##` sections with optional `{#id}` identity, renamed directives (`::actor`, `::cg`, `::sequence`, `::jump`, `::label`), domain-valued camera vocabulary (`framing`, `move`, `transition`), inline text modifiers, `{mono}` judged against the scene's POV, `<reward id=…>` ids, and lowerCamelCase authoring keys. Run `lute fix` to migrate lossless `0.36` forms; components and templates remain compile-time expansion with no separate engine id.
- **IR: 0.53.2.** Every command carries `kind`, `family`, and `position` (formerly `addr`), with timing nested under `timing`; the envelope carries `capabilitySnapshot` and a `sections` table, alongside the compiler-derived, sorted `requiredSemantics`. Engines gate the exact major.minor line, compare `requiredSemantics` with the immutable `lute.engine.yaml` matrix, and refuse removed 0.36 fields (`E-IR-REMOVED-FIELD`). Artifacts are otherwise unchanged from 0.37.0.
- **Implementation: shipped.** The checker, compiler, provider/plugin resolver, reference runtime, LSP, and CLI are implemented, tested Rust crates under [`crates/`](crates), with editor clients under [`editors/`](editors) and npm distribution under [`packages/`](packages). Run `lute version` to print all three axes.

The toolchain is MIT-licensed ([`LICENSE`](LICENSE)); releases are tracked in
[`CHANGELOG.md`](CHANGELOG.md).
