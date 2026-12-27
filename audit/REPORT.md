> See [current item and monster coverage, feat and invocation automation and latest tests](EFFECTS.md).

> See the [rules library, encounters and latest tests](LIBRARY.md).

> For the latest Artificer, subclass, multiclass and spell work, see the [2025 rules review](RULES-2025.md).

> This is the first audit. See the [follow-up report](CONTINUATION.md) for updated findings, remaining limitations and the final test results.

# C2 regular • engineering and rules review

The original app lives at C:\Projects\C2. This pass covers the standalone React / Vite sheet. The nested Whiteboard is a separate project. Regular C2 stores a roster, active ID, and preferences in browser storage. No account sync, backend database, canvas editor or HTML character export was found. Browser QA used disposable Chrome contexts and synthetic saves.

## Findings and verification checklist

- [x] P0 — Invalid saved JSON previously stopped startup. A stale tab could overwrite newer data. Read failures now preserve the original text, offer a raw download, and prevent writes. Failed saves display recovery actions. Sequential cross-tab conflicts were reproduced and blocked. Storage is still local, with no atomic multi-tab transaction. A downloaded roster is a JSON array. The wizard imports one character object at a time.
- [x] P0 — Deletion was immediate. Added confirmation and one-step undo until reload or another deletion. Keying the sheet by ID isolates editor state when changing characters. Added structural import checks and retained legacy proficiency strings through conversion. Nested homebrew records are not exhaustively validated.
- [x] P1 — See the rules matrix. The missing sheet template prevented PDF export. The fallback is a paginated play reference, with unsupported font characters replaced by ?. Keep JSON for a full backup. The optional fillable form and its limited number of spell rows remain untested.
- [x] P1 — Hidden rules UI loaded an absent PDF. Mount only when opened, check for local PDFs at server start/build, and offer official free rules when absent. Removed the client API key define. The local search path is preferred. Remote Gemini answers are unavailable in this configuration. No live credentials or accounts were used.
- [x] P2 — Fixed the 417px document at 390px width. Wrapped header and section controls, named icon actions, improved dark inputs and surface colors, added keyboard handling for the two primary dialogs and reduced motion CSS. Axe checks cover dark Core Stats only. Other dialogs, assistive technology, browser zoom, arbitrary accent colors and touch hardware still need review.
- [x] P2 — Scoped TypeScript to regular C2 and fixed image-result narrowing and modifier types. Production JS fell from 2782.17 kB to 2117.46 kB (23.9%), gzip from 786.55 to 619.48 kB. Without a rules PDF, the 1375.84 kB worker asset also drops out. CSS grew from 103.53 to 106.67 kB. Vite still flags a large bundle. Preserve the single-file-compatible script format until file-based launches have separate coverage.

## 2024 rules matrix

The links in each row refer to the revised rules. Numeric fixtures in tests/casters.json contain cantrip count, prepared spell capacity and slot counts by tier. Reviewed the [SRD 5.2.1 index](https://www.dndbeyond.com/srd) and [official errata changelog](https://www.dndbeyond.com/changelog). This is a targeted verification, not certification of the whole handbook or every later correction.

| Mechanic | Previous behavior | Change and evidence | Status |
|---|---|---|---|
| HP and Constitution | New modifier used on the new die and again for all levels | Use old modifier on the die with minimum 1, then adjust by modifier change times attained level. [Level advancement](https://www.dndbeyond.com/sources/dnd/br-2024/creating-a-character) | Tested including rolled HP, fixed HP and level 4 CON |
| Origin HP | Preview omitted Tough, creation missed species feat and Dwarf bonus | Apply Tough once and Dwarven Toughness once per level when recorded. [Species](https://www.dndbeyond.com/sources/dnd/br-2024/character-origins) and [feats](https://www.dndbeyond.com/sources/dnd/br-2024/feats) | Guided Farmer Dwarf Fighter 16 to 28 HP. Powerful Build already uses the corrected ability check |
| Proficiency and Hit Dice | Manual level change left dice stale and reset bonus | Reconcile dice, retain spent dice and nonstandard proficiency. Class switch updates die. [Creation](https://www.dndbeyond.com/sources/dnd/br-2024/creating-a-character) | Tested. An override equal to the standard bonus is indistinguishable from automatic |
| Paladin and Ranger | No level 1 slots, inconsistent spell choices | Two first-level slots and two prepared spells at level 1. Two slots and three prepared at level 2. [Class tables](https://www.dndbeyond.com/sources/dnd/br-2024/character-classes) | Tested |
| Core spellcasting | Competing spell totals, one pick per prepared level, incorrect cantrip milestones and six Wizard preparations | Use table deltas, keep two Wizard book additions, prepare first four of six at creation, preserve ritual flags. [Classes](https://www.dndbeyond.com/sources/dnd/br-2024/character-classes) | Compared all 160 rows across eight core caster classes. Wizard creation default reviewed in code |
| Pact Magic | Spent checkbox masks treated as counts, fourth tier-five slot clamped | Preserve masks or move the spent count when tier changes. Allow four slots from Warlock 17. [Warlock](https://www.dndbeyond.com/sources/dnd/br-2024/character-classes) | Unit tests and guided progression. Old template still has three fifth-tier boxes |
| Spell lookup | 25 unmatched names, mostly curly apostrophes. Non-concentration shown as instantaneous | Alias both punctuation forms, use embedded class data for missing keys, show concentration separately. [Spell descriptions](https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions) | All 391 resolve. Compared 378 distinct names from free class tables for level, listed memberships, school and ritual/concentration indicators. Free tables and detailed entries need reconciliation for Flaming Sphere and Crusader’s Mantle. Retained local schools. Extra class mappings, durations, damage, scaling and prose remain unverified |
| ASI and features | Could waste +2 at 19, duplicate or lose edited rows when revisiting a level | Block over-cap increases, retain matching existing feature rows, preview dice and changed slot totals, label Epic Boon. [Class advancement](https://www.dndbeyond.com/sources/dnd/br-2024/character-classes) | Fixed HP and ASI route tested. Prerequisites and many feat bonuses require manual review |
| Artificer and Nature Domain | Supplemental content mixed with core. Artificer used full slots | Mark legacy in builder or level-up. Artificer uses half progression and legacy preparation estimate | Provisional. No independent published supplemental source verified. Do not treat as a 2024 PHB class |

## QA and next work

Run npm test, npm run lint, npm run build and npm run test:browser with Chrome installed. The original project had no test script. Tests verify 13 classes at 20 levels and exercise 247 guided transitions in Chrome with one subclass per class, fixed HP and ability increases. These start with synthetic level-one records and use the first available library choices. They check level, HP, proficiency, Hit Dice, inventory, temporary HP and level-20 reload. Direct versus repeated comparison covers slot totals. Feature checks cover row shape and level bounds across subclass options, not the accuracy of every feature.

Other journeys cover guided creation, blank sheets, cancellation, mid-flow reload, numerical validation, offline spell selection, deletion, conflict handling, JSON export/reimport and opening the fallback PDF with pdf-lib. Layout probes cover all six default sections at widths 320, 390, 430, 768, 1024, 1366 and 1920. [Mobile before](before390.png) · [Mobile after](after390.png) · [Desktop before](before1366.png) · [Desktop after](after1366.png).

### Open work in priority order

- [ ] P1 — Model individual class levels before implementing multiclass or shared spell slots. The current single class field cannot represent multiclass progression. Subclass casting, resource recovery, rests, feat prerequisites, replacement restrictions and level reversal still need dedicated tests. Manual level editing is not a full rebuild.
- [ ] P1 — Independently verify remaining equipment, masteries, starting wealth, species languages, backgrounds, combat, conditions, companion, devotion, wild shape and spell data. Reconcile legacy records with opt-in migrations. No old save was mass-rewritten.
- [ ] P2 — Verify every optional tab and picker, drag reorder, portrait and special-item uploads, printed form, long Unicode PDFs, offline startup, simultaneous writes, nested dialogs and screen readers. Add stable pixel regression baselines. Current before/after screenshots are evidence, not automated pixel comparisons.

## Final results

TypeScript and production build passed. All 17 Node tests and 25 Chrome tests passed. The large fixture retained 20 sheets, all 391 spells and 3,000 inventory lines after edit and reload. The large fixture test took 4.7 seconds including setup and waits. This is a functional stress check. No rendering speed claim is implied.
