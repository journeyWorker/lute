# Sealed cast names and W-CAST-SEALED-NAME

Source: docs/superpowers/specs/2026-12-08-lute-sealed-cast-names.md

## Intent

A story often hides a character's name until she introduces herself. Lute gives each cast member one display name, so writers hide it by hand with `as="???"` on every early line, and nothing notices a line, a choice or a prompt that says the name before the reveal. The player also ignores `as=` today, so even the hand-written mask does not reach the screen.

## Desired outcome

A cast entry declares when its name is sealed (`sealed:`, a condition) and what to show meanwhile (`maskAs:`). The label of every line by that member shows the mask until the reveal and the name after it, with no per-line markup, in the reference runtime's line records and in the player. ==**The checker reports `W-CAST-SEALED-NAME` wherever the name itself is shown on a route where the member may still be sealed.**== Projects that declare no sealed member check, compile and play as before.

## User flow

1. F1 The writer sees a character whose name the player should not know yet → declares `sealed:` and `maskAs:` on the cast entry and writes the reveal (`::assert{introduced(cook)}`) where she introduces herself → lines before the reveal show the mask, lines after it show the name, and `lute check --deny-warnings` passes.
2. F2 The writer sees nothing that stops the name from appearing early → writes the name in a line, an `as=` label, a choice, a prompt or a directive text before the reveal on some route → whole-project `lute check` reports `W-CAST-SEALED-NAME` at that text.
3. F3 The writer sees a declaration that cannot work → writes `maskAs:` without `sealed:`, a mask equal to the name, a `sealed:` that is not a boolean condition, or one that reads an undeclared path or relation → `lute check` reports `E-CAST-DECL` or `E-UNDECLARED` at the entry.
4. F4 A player sees a line on screen → the runtime resolves the label (narration, then `as=`, then the mask while sealed, then the name, then the id) and puts the mask or the authored `as=` in the line record's existing `as` field → the player shows the record's `as`, else the cast name, `as=` included.

## Step detail

### F1 Seal and reveal

- `sealed:` is a CEL condition over state and facts, like `present:`. While it holds the name is sealed. An entry without `sealed:` is never sealed.
- The reveal is an ordinary write of what the condition reads; the tier of that state or relation decides how long the reveal lasts (scene, run, or for good).
- `maskAs:` defaults to `???`. A plugin `cast/*.yaml` entry takes the same keys.
- The project index carries `castSeals` (id to mask and condition); an engine masks the label of a listed member while the condition holds.
- A fact reveal is judged across scenes through the Must set; a state reveal is judged by enclosing guards only.

### F2 The name shown before the reveal

- Checked text: every content line (any speaker and role), `as=` values, choice texts, branch and hub prompts, and localizable directive text, after component and def expansion.
- A site names the member when the name occurs exactly (case-sensitive, NFC; word boundaries for Latin, Greek and Cyrillic, substring otherwise) or when a run-time placeholder there may render it (`occasionTarget`, a `{{path}}` whose labels contain it).
- The site is reported unless its presence context (enclosing guards and the fact Must set, as `W-CAST-ABSENT` uses) proves the condition false: any route counts.
- Single-document `check` decides without the fact envelope and may report more; whole-project `check` is the gate.
- The label of a line by the member is never an exposure: the rule masks it.

### F3 A broken declaration

- `E-CAST-DECL`: `sealed:` not a string or not boolean, `sealed:` without `name`, `maskAs:` without `sealed:`, an empty `maskAs:`, or a `maskAs:` equal to `name`.
- An undeclared path or relation in `sealed:` is `E-UNDECLARED`, as in `present:`.
- `W-DISPLAY-NAME-DUP` never compares masks.

### F4 The label on screen

- The reference runtime already copies a line's `as` onto the line record it emits; while the speaker is sealed it puts the mask there. The field is omitted when the cast name decides, so projects without sealed members emit the same records as before. There is no separate label field.
- `@lute-lang/player` reads the record's `as` before `index.cast`; today it reads only `index.cast` and so ignores `as=`.

## Acceptance

All on `docs/examples/games/tea-hollin`, where the cook is unnamed in her first kitchen line (`@cook{code="0010"}`) and named "Mrs. Dunn" in the prompt of the `askCook` hub and in the garden's `accuseCook` choice. The game gains a cast (cook: `name: Mrs. Dunn`, `maskAs: The cook`, `sealed: "!holds('introduced', ['cook'])"`), a `person` kind, a `tier: run` relation `introduced`, and, right after the cook's first kitchen line, `::assert{introduced(cook)}` and a line in which she gives her name.

- F1: `lute check --deny-warnings --project docs/examples/games/tea-hollin` passes and `lute test` passes its 7 tests and 3 plays. In `lute play --events` over `plays/magpie.play.yaml` the record of the cook's first kitchen line carries `as: "The cook"`, and the new line and the `leave` choice's cook line carry no `as`, so they show `Mrs. Dunn`. The other 13 games still pass `lute check --deny-warnings`, and `lute test --project docs/examples` stays green.
- F2: a vicar line saying "Mrs. Dunn" added to `scenes/parlour.lute` gives exactly one `W-CAST-SEALED-NAME` and fails `--deny-warnings`; the same line under `when="holds('introduced', ['cook'])"` gives none. A cook line with `as="Mrs. Dunn"` in the parlour gives one; without `as=` it gives none and its record carries `as: "The cook"`. Failure path covered: with the reveal moved into the `askCook` hub's `oven` choice, the `askCook` prompt and the garden's `accuseCook` choice are reported, because the cook is revealed on some routes only.
- F3: `maskAs: Mrs. Dunn` and a `maskAs:` without `sealed:` each give `E-CAST-DECL`; `sealed: "!holds('introducd', ['cook'])"` gives `E-UNDECLARED`.
- F4: in `@lute-lang/player`, Theo's first line in `docs/examples/games/seven-days/scenes/pier-theo-meet.lute` (`code="0010"`) shows `Boy with the nets`, not `Theo`.

## Questions and assumptions

- Decided by the owner: English, as the repository's documents.
- Decided by the owner: sealing moves into the core cast and supersedes the seal parts of the character/cast proposal. No project outside the repository is known to use the proposal's `::seal` and `::reveal`, so no migration beyond saying what is superseded.
- Decided by the owner: `sealed:` holds a CEL condition. An entry without the key is never sealed, so the flag stays on the rare side.
- Decided by the owner: the delta ships in 0.54.0, with an IR minor for `castSeals`; the resolved label travels in the line record's existing `as` field.
- Decided by the owner: partial names and nicknames (`aliases:`) come later.
- Decided by the owner: the 14 games under `docs/examples/games` pass `lute check --deny-warnings`, and `lute test --project docs/examples` stays green.

## Out of scope

- Quest, objective and entry titles, which are shown outside the flow.
- Names in translations.
- Partial names, nicknames and multi-stage reveals (they stay with per-line `as=`).
- Costumes, the character registry and voice keys of the character/cast proposal.
