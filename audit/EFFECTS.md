# Rules and automation follow-up

## Coverage in Rules

| Section | Complete open entries | Condensed entries | Index only |
| --- | ---: | ---: | ---: |
| [Magic items](https://www.aidedd.org/magic-item/) | 258 | 82 | 10 |
| [Monsters](https://www.aidedd.org/monster/) | 330 | 168 | 0 |

Use **Full text only** to limit results to complete [open entries](https://www.dndbeyond.com/srd). Each includes its starting page and source link. Formatting is adapted from a two-column PDF. Use the linked page for table layout. Some open versions use alternate names. AideDD-based summaries list available facts and may omit conditions, durations, triggers, lore, variant effects and exceptions. The condensed monster view includes action names where the site does not publish the effect, as with [Beholder](https://www.aidedd.org/monster/beholder).

**Add to inventory** copies an available description or labeled summary to the active character. It checks for an existing item of that name. Configure equipment and attunement modifiers separately.

The following entries had no available description or could not be verified on the requested site. Their index metadata is retained.

[Axe of the Dwarvish Lords](https://www.aidedd.org/magic-item/axe-of-the-dwarvish-lords), [Blackrazor](https://www.aidedd.org/magic-item/blackrazor), [Demonomicon of Iggwilv](https://www.aidedd.org/magic-item/demonomicon-of-iggwilv), [Enspelled Armor](https://www.aidedd.org/magic-item/enspelled-armor), [Enspelled Staff](https://www.aidedd.org/magic-item/enspelled-staff), [Enspelled Weapon](https://www.aidedd.org/magic-item/enspelled-weapon), [Eye and Hand of Vecna](https://www.aidedd.org/magic-item/eye-and-hand-of-vecna), [Sword of Answering](https://www.aidedd.org/magic-item/sword-of-answering), [Sword of Kas](https://www.aidedd.org/magic-item/sword-of-kas), [Wand of Orcus](https://www.aidedd.org/magic-item/wand-of-orcus)

A dash in the save column means the value could not be verified. This affects [Grell](https://www.aidedd.org/monster/grell), [Kuo-toa Monitor](https://www.aidedd.org/monster/kuo-toa-monitor), [Mezzoloth](https://www.aidedd.org/monster/mezzoloth), [Salamander Inferno Master](https://www.aidedd.org/monster/salamander-inferno-master), [Spectator](https://www.aidedd.org/monster/spectator), [Spy Master](https://www.aidedd.org/monster/spy-master). The scores came from the site index and modifiers were calculated from the scores.

Blink Dog uses 22 HP per the [publisher stat block](https://www.dndbeyond.com/sources/dnd/br-2024/creature-stat-blocks). All 498 entries are checked against the local index for AC, HP and CR. These are consistency checks and do not independently confirm every effect.

## Playing a Warlock

In **Features**, choose invocations using the Warlock level and capacity from the [Warlock table](https://www.dndbeyond.com/sources/dnd/br-2024/character-classes). The editor validates dependencies and repeated selections. It is also available for correcting existing builds. It does not enforce when the DM allows replacements. Existing free-text notes do not consume slots. Assign untagged multiclass cantrips to the right class before choosing targets. Only standard Warlock damage cantrips are recognized.

**Spellbook** shows 12 invocation spell options separately from normal prepared spells. The player resolves targeting, visibility, concentration and optional spell effects. Gift of the Depths tracks its free cast. Fiendish Vigor applies 12 temporary HP without discarding a larger pool. Features displays senses and movement benefits. Origin feats from Lessons of the First Ones can require manual follow-up choices.

In **Combat**, choose **Pact weapon turn** before attacking. The sheet assumes that weapon for the turn. Thirsting Blade and Devouring Blade use the highest eligible attack count. Eldritch Smite and Lifedrinker are optional once per turn, critical hits double the bonus dice and a simultaneous Divine Smite needs separate payment. Apply optional healing and target conditions at the table. Enter the second d20 for concentration advantage or use the kept die if already resolved.

Other automated effects include initiative proficiency from Alert, Defense in armor, speed from Speedy and Boon of Speed, Lucky points, Dueling, Heavy Weapon Mastery, Archery reminders and War Caster. Check existing manual adjustments for duplicated bonuses.

## Verification

[Unit results](unit-effects.txt) · [Chrome results](browser-effects.txt) · [Production build](build-effects.txt)

Run `npm run lint`, `npm test`, `npm run build` and `npm run test:browser`. For reference checks run `node scripts/check-library.mjs`, `node scripts/verify-spells.mjs`, `node scripts/verify-descriptions.mjs` and `node scripts/check-grants.mjs`. Rebuild the open data with `node scripts/import-srd.mjs path-to-pdf` using the [English publisher PDF](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf). The AideDD summaries are separately maintained.

This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.
