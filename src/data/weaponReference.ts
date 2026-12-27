// Numeric dice and mastery lookup from the revised Basic Rules equipment table.
const table:Record<string,[string,string]> = {
 "club": [
  "1d4 Bludgeoning",
  "Slow"
 ],
 "dagger": [
  "1d4 Piercing",
  "Nick"
 ],
 "greatclub": [
  "1d8 Bludgeoning",
  "Push"
 ],
 "handaxe": [
  "1d6 Slashing",
  "Vex"
 ],
 "javelin": [
  "1d6 Piercing",
  "Slow"
 ],
 "light hammer": [
  "1d4 Bludgeoning",
  "Nick"
 ],
 "mace": [
  "1d6 Bludgeoning",
  "Sap"
 ],
 "quarterstaff": [
  "1d6 Bludgeoning",
  "Topple"
 ],
 "sickle": [
  "1d4 Slashing",
  "Nick"
 ],
 "spear": [
  "1d6 Piercing",
  "Sap"
 ],
 "dart": [
  "1d4 Piercing",
  "Vex"
 ],
 "light crossbow": [
  "1d8 Piercing",
  "Slow"
 ],
 "shortbow": [
  "1d6 Piercing",
  "Vex"
 ],
 "sling": [
  "1d4 Bludgeoning",
  "Slow"
 ],
 "battleaxe": [
  "1d8 Slashing",
  "Topple"
 ],
 "flail": [
  "1d8 Bludgeoning",
  "Sap"
 ],
 "glaive": [
  "1d10 Slashing",
  "Graze"
 ],
 "greataxe": [
  "1d12 Slashing",
  "Cleave"
 ],
 "greatsword": [
  "2d6 Slashing",
  "Graze"
 ],
 "halberd": [
  "1d10 Slashing",
  "Cleave"
 ],
 "lance": [
  "1d10 Piercing",
  "Topple"
 ],
 "longsword": [
  "1d8 Slashing",
  "Sap"
 ],
 "maul": [
  "2d6 Bludgeoning",
  "Topple"
 ],
 "morningstar": [
  "1d8 Piercing",
  "Sap"
 ],
 "pike": [
  "1d10 Piercing",
  "Push"
 ],
 "rapier": [
  "1d8 Piercing",
  "Vex"
 ],
 "scimitar": [
  "1d6 Slashing",
  "Nick"
 ],
 "shortsword": [
  "1d6 Piercing",
  "Vex"
 ],
 "trident": [
  "1d8 Piercing",
  "Topple"
 ],
 "warhammer": [
  "1d8 Bludgeoning",
  "Push"
 ],
 "war pick": [
  "1d8 Piercing",
  "Sap"
 ],
 "whip": [
  "1d4 Slashing",
  "Slow"
 ],
 "blowgun": [
  "1 Piercing",
  "Vex"
 ],
 "hand crossbow": [
  "1d6 Piercing",
  "Vex"
 ],
 "heavy crossbow": [
  "1d10 Piercing",
  "Push"
 ],
 "longbow": [
  "1d8 Piercing",
  "Slow"
 ],
 "musket": [
  "1d12 Piercing",
  "Slow"
 ],
 "pistol": [
  "1d10 Piercing",
  "Vex"
 ]
};
export function weaponReference(name:string){
  const entry=table[name.trim().toLowerCase()];
  return entry ? entry[0]+' · Mastery: '+entry[1] : '';
}
