> For the latest Artificer, subclass, multiclass and spell work, see the [2025 rules review](RULES-2025.md).

# Regular C2 follow-up audit

The standalone app now tracks class levels individually. Use Multiclass below the level, then Level Up to advance a specific class. Enable Lore, Faith, Wild Shape and Companions in Settings. Existing single-class saves retain their layout. No live characters were migrated. [First audit and original findings](REPORT.md)

## Findings and changes

- **High** — One level field drove unrelated class benefits. Guided advancement now checks entry requirements, records training, tracks subclasses and hit dice by class, and uses total level for proficiency. It separates Pact Magic from shared spell slots, preserves spent slots and associates spells with casting classes. Short and long rests replenish tracked resources. Immediate undo is available until another edit. [Character creation and multiclassing](https://www.dndbeyond.com/sources/dnd/br-2024/creating-a-character)
- **High** — Incomplete subclass milestones, missing fixed spells and casting progressions could leave sheets short of features. The sheet uses the project handbook extract for subclass features. Tests check unlocks for all 48 core subclasses. The grant generator resolves 191 entries across 20 lists including legacy Nature. Eldritch Knight and Arcane Trickster now use class-based spell picks. The guided feat picker checks prerequisites and handles ability gains. [Classes](https://www.dndbeyond.com/sources/dnd/br-2024/character-classes) and [feats](https://www.dndbeyond.com/sources/dnd/br-2024/feats)
- **Medium** — Corrected Wild Shape limits, retained HP, form duration, Moon spellcasting, dark-mode contrast and the level source for Cleric and Druid panels. Fixed prayer cancellation, added removal confirmations and improved dark colors and dialog keyboard handling. Character creation persists armor and weapon training. Cleric and Druid orders affect training or cantrip choices on entry. Added language choices, starting wealth corrections and Alert initiative at creation. [Origins](https://www.dndbeyond.com/sources/dnd/br-2024/character-origins)
- **Medium** — Checked 38 weapon prices, weights and masteries, 13 armor entries, starting wealth and 16 backgrounds. Corrected Battleaxe weight and Net classification. Added nonstacking defense calculations, carrying capacity and exhaustion movement changes. [Equipment](https://www.dndbeyond.com/sources/dnd/br-2024/equipment) and [rules glossary](https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary)
- **Medium** — Replaced misleading spell duration defaults. The verifier matched 391 headings with zero differences in the compared fields of the local handbook extract. These include level, school, time, range, component flags, ritual and concentration. This checks consistency with the project source. Free rules have narrower coverage. [Spell descriptions](https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions) and [Player’s Handbook](https://www.dndbeyond.com/sources/dnd/phb-2024)

## Verification in the original project

TypeScript and the production build passed. [30 unit tests](unit-results.txt) and [32 Chrome tests](browser-results.txt) passed using synthetic data. Guided progression covered 247 transitions from levels 1 through 20 across 13 class paths, selecting one subclass per path and fixed HP. Separate cases exercised rolled HP, two casting subclasses, mixed Wizard/Warlock/Fighter progression, feat gates, recovery, imports, save conflicts, spell selection, inventory, uploads, purchases, drag ordering and fallback PDF export.

Two earlier runs were interrupted by unexpected navigations during different level-ups. [First log](browser-interrupted.txt) and [second log](browser-reloads.txt) are retained. Live reload was disabled on the test server for the final run. The user-facing server is unchanged.

Optional panels were enabled together on a Cleric 7 / Moon Druid 3. Chrome checked lore, cancelled and saved prayers, companion editing, Wild Shape use, bookmarks and reload. Dark screenshots include width overflow checks.

| View | 390 px | 1366 px |
|---|---|---|
| Original sheet | [Before](before390.png) | [Before](before1366.png) |
| Sheet after initial fixes | [After](after390.png) | [After](after1366.png) |
| Faith | [Phone](Faith390.png) | [Desktop](Faith1366.png) |
| Companions | [Phone](Companions390.png) | [Desktop](Companions1366.png) |
| Lore | [Phone](Lore390.png) | [Desktop](Lore1366.png) |
| Wild Shape | [Phone](Wild%20Shape390.png) | [Desktop](Wild%20Shape1366.png) |

Production JS measured 2,150.53 kB, 629.05 kB gzip. The original baseline was 2,782.17 kB, 786.55 kB gzip. This pass added 33.07 kB JS over the first audit. Vite still warns about a large chunk. These are size measurements only.

## Remaining limits and next checks

1. Expand pairwise subclass tests and automate conditional choices such as Circle of the Land terrain. Feature availability does not simulate every combat trigger or optional replacement. Review prior picks when a spell becomes automatically prepared. Manual edits and imported legacy levels do not replay guided progression. Artificer remains legacy.
2. Independently check spell effects, damage, scaling and exceptions against the intended edition. Audit remaining companion stat blocks and conditional bonuses. The current checks cannot certify every rules interaction.
3. Test supplied fillable PDFs when available, screen readers, physical touch input and simultaneous storage writes. The axe scan covers dark Core Stats. The screenshot comparisons are manual. Profile load time before changing bundle splitting.

