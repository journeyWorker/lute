---
status: Draft
title: "Sealed cast names and W-CAST-SEALED-NAME — spec delta draft"
---

# Sealed cast names and `W-CAST-SEALED-NAME` — spec delta draft

This is a draft of a normative delta to the Lute language. The words **MUST**,
**MUST NOT**, **SHOULD** and **MAY** have their RFC 2119 meanings. The base is
`main` at `085ce54b` (the 0.53.2 line); every file this draft cites is the same
there as at the draft's first base, `ef3b00ce`. It ships in **0.54.0** (a
language minor and an IR minor, for `castSeals`); when it is accepted it is
folded into `docs/proposals/scenario-dsl/0.54.0.md` and this file becomes
`Implemented` or `Superseded`.

## 1. Problem

Many stories hold back a character's name: the stranger at the counter is
"???" or "the cook" until she says who she is. Lute has no way to say so:

- The cast (dsl 0.23.0 §7) gives each speaker one display `name`. A line's
  `as=` (dsl 0.1.0 §7.1) overrides the label for that one line, so a writer
  who hides a name today writes `as="???"` on every line before the reveal
  (`docs/examples/games/seven-days/scenes/pier-theo-meet.lute` does this on
  Theo's lines `code="0010"`, `"0020"` and `"0030"`). One missed line shows
  the name.
- Nothing checks the text either. A narrator line, a choice, a prompt or
  another speaker can say the name before the reveal, and `lute check` is
  silent.
- The character/cast proposal (`docs/proposals/character-cast/0.0.1.md`)
  designed a `sealed` flag, a `maskAs` label, `::seal`/`::reveal` and a
  "forgot-to-seal" lint (§4, §5, §7.2, §8, §9) as a capability plugin. No such
  plugin ships (the "Dialogue and cast" page says so), and `sealed` is not in
  product code. It occurs only in tests: a `lute-manifest` unit test, a
  `scene.sealed` path in `lute-check`'s match tests, and a `reserved: true`
  relation named `sealed` in `crates/lute-check/tests/fact_env.rs`. The new
  key does not collide with them: `sealed:` is a key of a cast entry, not a
  state path or a relation name, so a project may keep a relation or a path
  called `sealed`.
- `@lute-lang/player` ignores `as=` today. The reference runtime already
  copies the line's `as` onto the line record it emits
  (`crates/lute-runtime/src/machine/mod.rs:137`, `LINE_DELIVERY_KEYS`, used at
  `crates/lute-runtime/src/machine/commands.rs:121`), but the player's
  `speakerName` reads only `index.cast`
  (`packages/player/src/cues/index.ts:151`,
  `packages/player/src/session/index.ts:177`), so the seven-days pier scene
  shows "Theo" where the source says "Boy with the nets".

## 2. The model

The cast already belongs to the core: schemas and plugin `cast` exports
declare it, the checker validates speakers, presence and emotions against it,
and the engine maps a speaker id to its `name`. Hiding a name is a property of
that same entry, so it is declared there.

### 2.1 Declaration

A cast entry MAY carry `sealed:` and `maskAs:`:

```yaml
cast:
  cook:
    name: Mrs. Dunn
    maskAs: The cook
    sealed: "!holds('introduced', ['cook'])"
```

- `sealed:` is a CEL condition. While it holds, the member's name is sealed.
  Absent `sealed:`, the member is never sealed: the flag lives on the rare
  side, and every entry that does not use it is unchanged.
- The condition reads state and facts like `present:` does (dsl 0.24.0 §4),
  so the author picks the reveal's lifetime through the tier of what it
  reads: a `tier: run` relation reveals for the rest of the run, a `user.*`
  path for good, a `tier: scene` relation for one scene.
- The reveal is an ordinary write of what `sealed:` reads, typically
  `::assert{introduced(cook)}`. No new directive is introduced.
- `maskAs:` is the label shown while sealed; absent, it is `???`.
- A plugin `cast/*.yaml` entry takes the same two keys.
- A fact is the recommended reveal: the fact Must set carries it across
  documents (`after:` formulas, entry reads), so text after the reveal in a
  later scene is known to be after it. A `sealed:` over a state path is
  decided by enclosing guards only, as `present:` is.

Declaration errors, `E-CAST-DECL` (new):

- `sealed:` that is not a string, or not a CEL expression of type `bool`;
- `sealed:` on an entry without `name` (there is no name to hide);
- `maskAs:` without `sealed:`, an empty `maskAs:`, or a `maskAs:` equal to
  the entry's `name`.

A path or relation in `sealed:` that is not declared is `E-UNDECLARED`, as in
`present:`. What `sealed:` reads counts as a read for every read-based
analysis (`lute impact`, unread-declaration warnings).

### 2.2 The label rule

A line's label is resolved, first match wins:

1. narration (`role: narration`, or the speaker `narrator`): no label;
2. the line's `as=`, after a component's `as=@p` is bound (dsl 0.26.0 §3.1);
3. the speaker's `maskAs` (or `???`), when it has `sealed:` and the condition
   holds at the moment the line is presented;
4. the speaker's cast `name`;
5. the speaker id.

Steps 1, 2, 4 and 5 are today's rule; step 3 is new. Step 3 is decided at run
time, against live state and facts, because whether a line comes before or
after the reveal depends on the route.

- **IR.** The project index gains `castSeals`, an object from cast id to
  `{ "mask": "<maskAs or ???>", "sealed": <celSlot> }`, present only for sealed
  members. `index.cast` keeps its shape. An engine MUST apply step 3 for every
  speaker in `castSeals`; an engine that ignores it shows the name.
- **The line record's `as`.** The resolved label travels in the existing `as`
  field of the line record the runtime emits; there is no second label field.
  The reference runtime sets `as` on the emitted record to the label that
  step 2 or step 3 decided (the authored `as=`, or the mask while the speaker
  is sealed) and omits it when steps 4 and 5 decide, so the output of a
  project with no sealed member is unchanged. The IR line record's `as` stays
  the authored value. A consumer shows the record's `as` when present, else
  the speaker's `index.cast` name, else the id, and never applies `castSeals`
  itself. `@lute-lang/player` (`speakerName`, the two sites cited in §1) is
  changed to read `as` first; that is the whole fix of its `as=` defect.

Only the label is masked. Every name in text, whether written by the author or
substituted at compile time (a component's `{{@who}}`, dsl 0.26.0 §3.1), is
text the reader sees as written, and §3 checks it.

## 3. `W-CAST-SEALED-NAME`

### 3.1 Exposure sites

The checker examines the player-visible text of every flow position, in the
source language, after compile-time expansion of components and defs and with
inline-modifier delimiters removed (the text the IR record carries):

- the text of every content line, of every role and speaker (`{vo}`, `{os}`,
  `{mono}` and thoughts included);
- a line's `as=` value;
- a `<choice>`'s `text`, and a `<branch>`'s or `<hub>`'s `prompt`;
- directive text attributes the IR carries as localizable text (dsl 0.51.0).

A site **names** a sealed member M with `name: N` when:

- **literal:** N occurs in the text, compared after NFC normalization and
  case-sensitively. Where N begins (ends) with a letter or digit of a script
  that separates words with spaces (Latin, Greek, Cyrillic), the character
  before (after) the occurrence MUST NOT be a letter or digit, so `Ana` does
  not occur in `Banana`. In other scripts a substring match counts, so a
  Korean name followed by a particle (`민수는`) is an occurrence of `민수`;
- **placeholder:** the text holds a run-time placeholder that may render N:
  an `occasionTarget` placeholder over a kind that has M as a member and no
  entity label for it, or a `{{path}}` whose labels (`stateEntry.labels`,
  entity `labels`) include one in which N occurs by the literal rule.

Not exposures: the label of a line by M (§2.2 masks it); `code=`, ids,
comments and CEL; quest, objective and entry titles (they have no position in
the flow; §10); translations in locale bundles (§10).

### 3.2 Before the reveal

At each site that names M, the checker takes the presence context
`W-CAST-ABSENT` uses: the conjunction of the enclosing guards (line `when=`,
match arms, choice guards, a beat's or scene's `when:`), with the fact Must
set on every route to the site and the assumptions of dsl 0.24.0 §4 and §6.
It MUST report `W-CAST-SEALED-NAME` unless the condition decider decides that
the context implies that M's `sealed:` condition is false. The judgement is
over all routes: a site reached sealed on any route is reported.

As with `W-CAST-ABSENT`, single-document `lute check` decides without the
fact envelope and may report a site that whole-project `lute check`, deciding
under the envelope, drops; the whole-project result is the one a game gate
reads.

```
./scenes/parlour.lute:12:22: warning [W-CAST-SEALED-NAME] `Mrs. Dunn`, the name of sealed cast member `cook`, may be shown before it is revealed: nothing here rules out `sealed` (`!holds('introduced', ['cook'])`) — reveal it first, or guard this text
```

### 3.3 Other diagnostics

- `W-DISPLAY-NAME-DUP` (dsl 0.26.0 §2.8) compares `name` only. A `maskAs` is
  never compared: two sealed members that both show `???` is the intent.
- `lute context` lists `sealed:` and `maskAs:` with each cast entry; the
  language server shows them on hover over a speaker.

## 4. Diagnostics summary

| Code | Severity | Where | Meaning |
|---|---|---|---|
| `W-CAST-SEALED-NAME` | warning | single-document `check` (no facts), whole-project `check` (fact envelope) | A sealed member's name may be shown on a route where it is not yet revealed. New. |
| `E-CAST-DECL` | error | schema and plugin cast load | `sealed:` or `maskAs:` malformed (§2.1). New. |
| `E-UNDECLARED` | error | as for `present:` | An undeclared path or relation in `sealed:`. New site. |

All are entered in the diagnostics registry (`lute explain`) and the
diagnostics reference pages (English and Korean). The character/cast
proposal's "forgot-to-seal" lint (§9) is not added: with the seal on the
project's cast entry, a member cannot appear before it is sealed.

## 5. Relation to the character/cast proposal

This delta moves name sealing into the core cast and supersedes, in
`docs/proposals/character-cast/0.0.1.md`: `sealed` and `maskAs` in `cast:`
frontmatter (§4), `scene.cast.<id>.sealed` (§5), step 4 of the label rule
(§7.2), `::seal` and `::reveal` (§8), and the forgot-to-seal lint (§9). Its
registry, costumes, `::wear` and voiceKey rules are untouched. The proposal
stays frozen history; no plugin in this repository implements the superseded
parts, so nothing here migrates. A project that wrote the proposal's form
moves to:

| Proposal form | Core form |
|---|---|
| frontmatter `cast: { x: { sealed: true, maskAs: "…" } }` | schema `cast: { x: { name: …, maskAs: "…", sealed: "!holds('introduced', ['x'])" } }` |
| `::reveal{character="x"}` | `::assert{introduced(x)}` |
| `::seal{character="x"}` | `::retract{introduced(x)}` |

## 6. Decisions

| # | Decision | Rejected alternatives and why |
|---|---|---|
| B1 | Sealing is a key of the core cast entry. | **A field-meaning annotation** (the plugin keeps `scene.cast.<id>.sealed` and marks it with a closed `semantics` flag the core understands): the analysis walks the beat graph with the decider and the Must set, and the label is resolved at run time; both are core code under the data↔code boundary (`docs/plugin-system.md`), so the flag would only point the core at its own job, and the display name would have two sources (the core cast `name` and the plugin registry `name`). **A plugin `lints` export** (plugin-system 0.0.5): lints are advisory metric assertions and cannot follow routes. **The per-line convention** (`as="???"`, or `???-id` speaker strings): it is what leaks. |
| B2 | `sealed:` is a CEL condition; the reveal is an ordinary fact or state write. | **`sealed: true` plus a reserved `cast.<id>.sealed` path and core `::seal`/`::reveal` directives**: a new reserved namespace and two core directives, and a boolean cannot say whether the reveal lasts a scene, a run or for good; a condition reuses tiers, facts and the decider that already judge `present:`. **`sealed: true` plus `revealedBy: <path>`**: two keys for one concept. **Label-only checking** (keep per-line `as=` and only warn where it is missing): the cast design already chose "flip once, every later line follows". |
| B3 | Before the reveal means on any route; the site is reported unless the context proves the member revealed. | **Some route revealed**: misses the spoiler on the other routes, which is the bug. **Play and test walks only**: cover only the walked routes. |
| B4 | Masking is the label only; every name in text is checked. | **Masking names in text at run time**: the engine would have to rewrite prose, in every language, and a compile-time `{{@who}}` is already literal text. |
| B5 | Exact name, case-sensitive, word boundaries for space-separated scripts. | **Case-insensitive, partial or fuzzy matching**: false positives on ordinary words; partial names and aliases come later (§10). |
| B6 | `W-CAST-SEALED-NAME` is a warning. | **An error**: the analysis is conservative and can report a site the author knows is ordered, like `W-CAST-ABSENT`, which is a warning; a game gate fails it with `--deny-warnings`. |
| B7 | The resolved label rides the line record's existing `as` field, set only when `as=` or the mask decided it. | **A new `label` field beside `as`**: two fields for one concept, and a consumer would not know which to trust. **`as` on every line** (the cast name included): every event stream and snapshot of every project changes, to carry what `index.cast` already gives. |

## 7. Prior art

- **Name as state.** Ren'Py's cookbook changes a character's name by making
  the name a variable and setting it at the reveal
  ([Ren'Py, "Who's that? Changing character names during the game"](https://www.renpy.org/wiki/renpy/doc/cookbook/Who%27s_that%3F));
  Naninovel does the same with a display name bound to a variable
  (`@set PlayerName="Mystery Man"`, later `"Dr. Stein"`;
  [Naninovel, Characters § Display Names](https://naninovel.com/guide/characters#display-names)).
  Both flip once and every later line follows, as §2.2 does. Lute has no
  string state, so the flip is a condition and the mask is a static label.
- **Per-line override.** `as=` is the per-line label that both engines also
  allow; it keeps highest precedence (§2.2 step 2).
- **Release of a secret.** Checking that a secret is not output before the
  program releases it is the *when* dimension of declassification in
  information-flow control
  ([Sabelfeld and Sands, "Declassification: Dimensions and Principles", J. Computer Security 17(5), 2009](https://www.cse.chalmers.se/~andrei/sabelfeld-sands-jcs07.pdf)).
  The name is the secret, the `sealed:` condition becoming false is the
  release, and `W-CAST-SEALED-NAME` is a static check that no output precedes
  it on any route. No narrative engine we found ships such a check.

## 8. Acceptance scenarios

All on `docs/examples/games/tea-hollin`, the same game as the `writers:`
delta. Lines are named by scene, choice id and `code=`, which outlive line
numbers. The cook is unnamed in her first line (`scenes/kitchen.lute`,
`@cook{code="0010"}`) and named "Mrs. Dunn" in the prompt of the `askCook`
hub and in the garden's `accuseCook` choice (its `text` and Pippa's line
`code="0030"` inside it).

Setup, applied to the game:

- `world.schema.yaml` gains:

  ```yaml
  cast:
    pippa:      { name: Pippa }
    aunt_mabel: { name: Aunt Mabel }
    vicar:      { name: The Vicar }
    cook:       { name: Mrs. Dunn, maskAs: The cook, sealed: "!holds('introduced', ['cook'])" }

  entities:
    person: { members: [aunt_mabel, vicar, cook] }

  relations:
    introduced: { args: [person], tier: run }
  ```

- `scenes/kitchen.lute` gains, right after `@cook{code="0010"}`:

  ```lute
  ::assert{introduced(cook)}
  @cook{code="0040"}: Mrs. Dunn, miss. Thirty years below stairs.
  ```

Scenarios:

1. **The game holds.** `lute check --deny-warnings --project
   docs/examples/games/tea-hollin` passes: the `askCook` prompt follows the
   reveal in the same scene, and the garden (after the kitchen in the chapter
   chain) starts with `introduced(cook)` in its Must set, so the
   `accuseCook` choice is not reported. `lute test --project
   docs/examples/games/tea-hollin` passes its 7 tests and 3 plays.
2. **The label flips once.** In `lute play --events` over
   `plays/magpie.play.yaml` (it takes `scullery`, then `leave`), the record
   of the kitchen's `@cook{code="0010"}` carries `as: "The cook"`; the
   records of the new `code="0040"` line and of the `leave` choice's
   `@cook{code="0030"}` carry no `as`, and the player labels them
   `Mrs. Dunn` from `index.cast`.
3. **A name in the text is caught.** Add, after the parlour's
   `@vicar{code="0010"}`, `@vicar{code="0020"}: Mrs. Dunn would never touch
   the good silver.` Whole-project `check` reports exactly one
   `W-CAST-SEALED-NAME` at that line, and `--deny-warnings` fails.
4. **A name in the label is caught.** Add, in `parlour.lute`,
   `@cook{code="0010" as="Mrs. Dunn"}: Tea's up!`: one `W-CAST-SEALED-NAME`
   at the `as=` value.
5. **A masked label is not an exposure.** The same line without `as=`
   reports nothing, and its emitted record carries `as: "The cook"`.
6. **A guard clears it.** Scenario 3's line with
   `when="holds('introduced', ['cook'])"` reports nothing.
7. **Every route counts.** Move the `::assert{introduced(cook)}` into the
   `oven` choice of the `askCook` hub. Whole-project `check` now reports
   `W-CAST-SEALED-NAME` at the `askCook` prompt and at the garden's
   `accuseCook` choice (its `text` and Pippa's line): the cook is revealed on
   some routes only.
8. **Declarations are checked.** `maskAs: Mrs. Dunn` is `E-CAST-DECL`;
   `maskAs: The cook` without `sealed:` is `E-CAST-DECL`;
   `sealed: "!holds('introducd', ['cook'])"` is `E-UNDECLARED`.
9. **The player shows `as=`.** In `@lute-lang/player`, the first Theo line
   of `docs/examples/games/seven-days/scenes/pier-theo-meet.lute`
   (`@theo{code="0010" … as="Boy with the nets"}`) shows the label
   `Boy with the nets`, not `Theo`.
10. **Every other project is unchanged.** `lute check --deny-warnings
    --project <game>` still passes for each of the other 13 games under
    `docs/examples/games` (none declares `sealed:`), and `lute test
    --project docs/examples` stays green.

## 9. Breaking changes and migration

| Class | Change | Migration |
|---|---|---|
| Syntax | A cast entry MAY carry `sealed:` and `maskAs:`. | None for projects that do not use them. |
| Diagnostics | `W-CAST-SEALED-NAME`, `E-CAST-DECL`, a new `E-UNDECLARED` site. | Fire only on projects that declare `sealed:`. |
| IR | The project index gains `castSeals`; an engine MUST mask the label of a member listed there. | An engine that shows labels implements §2.2 step 3. |
| Runtime | The reference runtime puts the resolved label in the emitted line record's `as` (§2.2). | `@lute-lang/player` reads `as` before `index.cast`. |
| Release | Both deltas ship in 0.54.0. | None. |

## 10. Open items and out of scope

The owner's answers to the review round are recorded here; an item with no
answer yet says so.

- **Value of `sealed:`.** Decided: a CEL condition. An entry without the key
  is never sealed, so the flag stays on the rare side.
- **Emitted label field.** Decided: the existing `as` of the line record
  (§2.2, B7); no `label` field.
- **Release.** Decided: 0.54.0.
- **Language of the briefs and specs.** Decided: English.
- **Migration of the proposal's `::seal`/`::reveal`.** Decided: none needed;
  no project outside this repository is known to use them, so §5 only states
  what is superseded.
- **Partial names and aliases.** Decided: later. "Dunn" alone, a nickname or
  a title is not matched; an `aliases:` list on the cast entry would extend
  §3.1 in its own delta.
- **Titles.** Out of scope: quest, objective and entry titles are shown
  outside the flow, at times the engine chooses, so "before the reveal" has
  no route to judge.
- **Translations.** Out of scope: the cast `name` has one language; checking
  translated text needs per-locale names.
- **Multi-stage reveals** (`???`, then a nickname, then the name). Out of
  scope: they stay with per-line `as=`, as in the character/cast proposal
  (Appendix B).
- **Approval.** Open: the brief `sealed-cast-names` is approved by the project
  owner through canon; implementation waits for it.
