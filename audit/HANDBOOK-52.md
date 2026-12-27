# Handbook comparison for the 52 supplemental checks

All 52 spell descriptions matched the [2024 Player’s Handbook PDF in Drive](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk) after normalization. The page numbers below refer to the 752-page D&D Beyond print, dated September 11, 2024. This is the printing behind the project extract. The [publisher’s errata](https://www.dndbeyond.com/sources/dnd/sae/players-handbook) list no Chapter 7 correction by name for these 52 spells.

The verifier compares the full text of each body, including higher-level effects and stat blocks, after removing layout, spacing, case, captions and most punctuation. It preserves digits and plus and minus signs. The PDF reader returned a missing glyph in 45 positions. The comparison allowed that glyph only at an expected fi, fl, ff, ffi or ffl sequence. The table counts those matches separately. It does not verify each printed glyph visually or simulate the effects.

The [official class tables](https://www.dndbeyond.com/sources/dnd/br-2024/character-classes) also supplied level and school comparisons for 49 names. A dash means no corresponding table row was found. For **Crusader’s Mantle**, the Paladin table gives Transmutation and the individual spell entry gives Evocation. The app retains Evocation from the spell entry. No school discrepancy was found in the other 48 matches.

Run `node scripts/check-handbook.mjs "<path to the handbook PDF>"` to reproduce the body checks. [Machine-readable results](pdf-result.json) · [Earlier comparison of all 391 spells](SPELL-CHECKS.md)

| Spell | PDF pages | Body | Ligature matches | Class table |
|---|---:|---|---:|---|
| [Arcane Gate](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=460) | 460 | Match | 1 | Level and school match |
| [Arcane Vigor](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=461) | 461 | Match | 1 | Level and school match |
| [Armor of Agathys](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=462) | 462 | Match | 0 | Level and school match |
| [Arms of Hadar](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=462) | 462 | Match | 0 | Level and school match |
| [Aura of Purity](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=464) | 464 | Match | 0 | Level and school match |
| [Aura of Vitality](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=464) | 464 | Match | 0 | Level and school match |
| [Banishing Smite](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=465) | 465 | Match | 0 | Level and school match |
| [Beast Sense](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=466) | 466 | Match | 1 | Level and school match |
| [Blade Ward](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=469) | 469 | Match | 0 | Level and school match |
| [Blinding Smite](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=470) | 470 | Match | 0 | Level and school match |
| [Circle of Power](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=475) | 475 | Match | 0 | Level and school match |
| [Cloud of Daggers](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=476) | 476 | Match | 0 | Level and school match |
| [Compelled Duel](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=478) | 478 | Match | 0 | Level and school match |
| [Conjure Barrage](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=481) | 481 | Match | 0 | Level and school match |
| [Conjure Volley](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=483) | 483 | Match | 0 | Level and school match |
| [Cordon of Arrows](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=488) | 488 | Match | 2 | Level and school match |
| [Crown of Madness](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=490) | 490 | Match | 0 | Level and school match |
| [Crusader’s Mantle](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=491) | 491 | Match | 0 | School differs |
| [Destructive Wave](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=495) | 495 | Match | 0 | Level and school match |
| [Elemental Weapon](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=506) | 506 | Match | 0 | Level and school match |
| [Feign Death](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=513) | 513 | Match | 0 | Level and school match |
| [Fount of Moonlight](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=523) | 523 | Match | 0 | Level and school match |
| [Friends](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=523) | 523–524 | Match | 1 | Level and school match |
| [Grasping Vine](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=530) | 530 | Match | 0 | Level and school match |
| [Hail of Thorns](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=534) | 534 | Match | 0 | Level and school match |
| [Hunger of Hadar](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=540) | 540 | Match | 2 | Level and school match |
| [Jallarzi’s Storm of Radiance](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=546) | 546 | Match | 2 | Level and school match |
| [Lightning Arrow](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=551) | 551 | Match | 0 | Level and school match |
| [Mind Sliver](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=562) | 562 | Match | 0 | Level and school match |
| [Power Word Fortify](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=576) | 576 | Match | 0 | Level and school match |
| [Staggering Smite](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=602) | 602 | Match | 0 | Level and school match |
| [Steel Wind Strike](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=602) | 602 | Match | 2 | Level and school match |
| [Summon Aberration](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=605) | 605–606 | Match | 4 | Level and school match |
| [Summon Beast](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=606) | 606–607 | Match | 3 | Level and school match |
| [Summon Celestial](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=608) | 608–609 | Match | 3 | Level and school match |
| [Summon Construct](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=610) | 610–611 | Match | 2 | — |
| [Summon Elemental](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=614) | 614–615 | Match | 4 | Level and school match |
| [Summon Fey](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=615) | 615–616 | Match | 3 | Level and school match |
| [Summon Fiend](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=617) | 617–618 | Match | 5 | Level and school match |
| [Summon Undead](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=619) | 619–620 | Match | 5 | Level and school match |
| [Swift Quiver](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=621) | 621 | Match | 1 | Level and school match |
| [Synaptic Static](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=622) | 622 | Match | 0 | Level and school match |
| [Tasha’s Bubbling Cauldron](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=623) | 623 | Match | 2 | Level and school match |
| [Telepathy](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=625) | 625 | Match | 0 | — |
| [Thorn Whip](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=628) | 628 | Match | 0 | Level and school match |
| [Thunderclap](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=628) | 628 | Match | 0 | Level and school match |
| [Thunderous Smite](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=629) | 629 | Match | 0 | Level and school match |
| [Toll the Dead](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=630) | 630 | Match | 0 | Level and school match |
| [Witch Bolt](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=643) | 643 | Match | 1 | Level and school match |
| [Word of Radiance](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=644) | 644 | Match | 0 | — |
| [Wrathful Smite](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=644) | 644 | Match | 0 | Level and school match |
| [Yolande’s Regal Presence](https://drive.google.com/file/d/1-7Fi0Ouw5Qv8jzOtaGYL_WxAwOgIy2CL/view?usp=drivesdk#page=645) | 645 | Match | 0 | Level and school match |

