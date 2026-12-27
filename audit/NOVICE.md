# First character walkthrough, levels 1 through 5

All 13 Chrome runs passed. Each used a fresh browser context, a new character through Character Builder, visible controls for choices and all four level-ups, and a reload at level 5. The test read the isolated save for assertions. No player saves were modified. This was an automated simulation of a beginner's path, without human usability participants.

For comparison each character was a Dwarf with the Farmer background, Tough, point buy, average HP and Durable (+1 Constitution) at level 4. Skill picks and most spell choices followed the order offered in the UI. Each build checks HP, hit dice, feats, subclass, proficiency bonus, spells, duplicate names, preparation and slot levels. Prepared counts exclude cantrips and exempt spells. Spell lists below include grants and unprepared book entries.

| Class | Subclass | Level 5 HP | Cantrips | Prepared | Slots by level |
| --- | --- | ---: | ---: | ---: | --- |
| Artificer | Alchemist | 58 | 3 | 6 | 4 / 2 |
| Barbarian | Path of the Berserker | 70 | 0 | 0 | — |
| Bard | College of Valor | 58 | 3 | 9 | 4 / 3 / 2 |
| Cleric | Life Domain | 58 | 4 | 9 | 4 / 3 / 2 |
| Druid | Circle of the Moon | 58 | 4 | 9 | 4 / 3 / 2 |
| Fighter | Champion | 64 | 0 | 0 | — |
| Monk | Warrior of the Open Hand | 58 | 0 | 0 | — |
| Paladin | Oath of Devotion | 64 | 0 | 6 | 4 / 2 |
| Ranger | Hunter | 64 | 0 | 6 | 4 / 2 |
| Rogue | Arcane Trickster | 58 | 3 | 4 | 3 |
| Sorcerer | Draconic Sorcery | 57 | 5 | 9 | 4 / 3 / 2 |
| Warlock | Fiend Patron | 58 | 3 | 6 | 2 at level 3 |
| Wizard | Evoker | 52 | 4 | 9 | 4 / 3 / 2 |

## What needed attention

- The single-class Warlock could not record a pact weapon hit with Eldritch Smite selected. The fix debits the main spell grid on a single-class sheet and retains the separate Pact pool on multiclass sheets. The Warlock chose Pact of the Blade, Eldritch Mind, Fiendish Vigor, Thirsting Blade and Eldritch Smite. The browser confirmed that the hit spent one level 3 slot.
- Spell overlap left two open preparations on the Life Cleric, one on the Moon Druid and one on the Draconic Sorcerer. Each could be filled through Spellbook. The Wizard also needed five additional book spells toggled prepared. All these selections persisted.
- Druid chose Warden. At level 2 the test opened and bookmarked Cat, Rat, Spider and Wolf, verified Brown Bear and Owl were unavailable, spent both uses and recovered one with the short rest control. At level 4 the Moon Druid added Brown Bear and Giant Spider. Owl stayed unavailable. All six bookmarks persisted. Wild Shape tracks reference forms and uses. Spending a use does not apply a selected beast's complete stats to the character.
- Cleric chose Protector. The Rogue became an Arcane Trickster and gained spells at level 3. One build per class leaves other subclasses, species, feats and optional class features untested by this matrix.

## Spell selections

### Artificer

- Level 1 added Acid Splash, Dancing Lights, Alarm, Cure Wounds, Mending
- Level 2 added Detect Magic
- Level 3 added Disguise Self, Healing Word, Ray of Sickness
- Level 4 added Expeditious Retreat
- Level 5 added Aid, Flaming Sphere, Melf’s Acid Arrow

### Bard

- Level 1 added Blade Ward, Dancing Lights, Animal Friendship, Bane, Charm Person, Color Spray
- Level 2 added Command
- Level 3 added Aid
- Level 4 added Friends, Animal Messenger
- Level 5 added Bestow Curse, Blindness/Deafness

### Cleric

- Level 1 added Guidance, Light, Mending, Bane, Bless, Command, Create or Destroy Water
- Level 2 added Cure Wounds
- Level 3 added Augury, Aid, Lesser Restoration
- Level 4 added Resistance, Blindness/Deafness
- Level 5 added Animate Dead, Aura of Vitality, Mass Healing Word, Revivify
- Additional Spellbook choices were Healing Word, Sanctuary

### Druid

- Level 1 added Druidcraft, Elementalism, Animal Friendship, Charm Person, Create or Destroy Water, Cure Wounds, Speak with Animals
- Level 2 added Detect Magic
- Level 3 added Aid, Moonbeam, Starry Wisp
- Level 4 added Guidance, Animal Messenger
- Level 5 added Augury, Aura of Vitality, Conjure Animals
- Additional Spellbook choices were Entangle

### Paladin

- Level 1 added Bless, Command
- Level 2 added Compelled Duel, Divine Smite
- Level 3 added Cure Wounds, Protection from Evil and Good, Shield of Faith
- Level 4 added Detect Evil and Good
- Level 5 added Detect Magic, Aid, Zone of Truth, Find Steed

### Ranger

- Level 1 added Alarm, Animal Friendship, Hunter’s Mark
- Level 2 added Cure Wounds
- Level 3 added Detect Magic
- Level 4 added Detect Poison and Disease
- Level 5 added Aid

### Rogue

- Level 1 added no spells
- Level 2 added no spells
- Level 3 added Acid Splash, Blade Ward, Alarm, Burning Hands, Charm Person, Mage Hand
- Level 4 added Chromatic Orb
- Level 5 added no spells

### Sorcerer

- Level 1 added Acid Splash, Blade Ward, Chill Touch, Dancing Lights, Burning Hands, Charm Person
- Level 2 added Chromatic Orb, Color Spray
- Level 3 added Arcane Vigor, Blindness/Deafness, Alter Self, Command, Dragon’s Breath
- Level 4 added Elementalism, Blur
- Level 5 added Blink, Clairvoyance, Fear, Fly
- Additional Spellbook choices were Shield

### Warlock

- Level 1 added Blade Ward, Chill Touch, Armor of Agathys, Arms of Hadar
- Level 2 added Bane
- Level 3 added Charm Person, Burning Hands, Command, Scorching Ray, Suggestion
- Level 4 added Eldritch Blast, Cloud of Daggers
- Level 5 added Comprehend Languages, Fireball, Stinking Cloud

### Wizard

- Level 1 added Acid Splash, Blade Ward, Chill Touch, Alarm, Burning Hands, Charm Person, Chromatic Orb, Color Spray, Comprehend Languages
- Level 2 added Detect Magic, Disguise Self
- Level 3 added Alter Self, Arcane Lock
- Level 4 added Dancing Lights, Arcane Vigor, Augury
- Level 5 added Animate Dead, Bestow Curse

## Evidence

[13 builder runs](novice.log) · [56 unit tests](novice-unit.txt) · [19 related browser tests](novice-regression.txt) · [Production build](novice-build.txt)

Run `npx playwright test tests/novice.spec.mjs --fully-parallel --workers=3` from regular C2. Type checking passed. The build still warns about bundle size.

