> See [current item and monster coverage, feat and invocation automation and latest tests](EFFECTS.md).

# Rules library and combat follow-up

Open Rules in the sidebar. Search by name or tag, then choose an entry. The group filter uses spell level, feat category, minimum Warlock level, rarity or challenge rating. The local PDF and assistant remain available when installed. Existing spell and feat descriptions are left alone until the player chooses **Use 2024 text** and confirms the replacement. Copy any notes out of the affected fields first.

## Coverage

- The 391 spell bodies and metadata were checked against the project's 2024 handbook extract with [publisher corrections](https://www.dndbeyond.com/sources/dnd/sae/players-handbook). See the [previous public rules comparison](RULES-2025.md) and the [52 additional handbook checks](HANDBOOK-52.md). The [AideDD spell index](https://www.aidedd.org/spell/) returned a verification page, so this is not a verbatim website comparison.
- The update corrects Flaming Sphere's school, upcasting for Conjure Elemental, Conjure Minor Elementals and Conjure Fey, and temporary HP behavior for Animal Shapes, Shapechange, Polymorph and True Polymorph. It restores the rest of the Counterspell and Hellish Rebuke triggers and shows material requirements. The casting time and description can be refreshed together on saved spells.
- [75 feats](https://www.aidedd.org/feat/) occupy 77 picker entries because Magic Initiate has three lists. The verifier compares bodies and prerequisites against the handbook after removing formatting and punctuation, and checks repeatability against the index. Poisoner's duplicated word was removed. [28 invocations](https://www.aidedd.org/invocation/) have local handbook descriptions and prerequisite text.
- [350 magic items](https://www.aidedd.org/magic-item/) and [498 monsters](https://www.aidedd.org/monster/) have local reference facts. Open AideDD for complete item effects and creature stat blocks. Entry links are generated from names. The category links are available if an individual address differs or requires verification. Only selected external destinations were checked. These indexes do not grant abilities or simulate item and monster effects.

## Combat and control help

In Combat choose **Start encounter**. Enter rolls and situational facts such as target condition, weapon type or advantage. The sheet tracks turn resources, reactions, critical dice, concentration, damage and supported class effects. It does not infer positioning, other creatures' turns, every optional choice or DM rulings. Examples exercised include Champion / Assassin / Berserker with Action Surge, Paladin / Warlock / Sorcerer with shared and Pact slots, Hunter / Rogue / Champion with per-turn effects and Monk / Rogue / Wild Heart with competing reactions.

Hover or focus a control, use F1 or turn on Control help to inspect by touch. [Phone combat view](encounter390.png) and [touch help](touch-help390.png).

## Reproduction

Run `npm run lint`, `npm test`, `npm run build` and `npm run test:browser`. Run `node scripts/verify-spells.mjs`, `node scripts/verify-descriptions.mjs`, `node scripts/check-grants.mjs` and `node scripts/check-library.mjs` for data checks. After re-extracting the source, use `node scripts/check-library.mjs --write` to regenerate invocation and spell metadata. These comparisons verify the reference data. They do not execute every rules interaction.

See [unit results](unit-library.txt), [Chrome results](browser-library.txt) and [build output](build-library.txt). The build warns about bundle size.
