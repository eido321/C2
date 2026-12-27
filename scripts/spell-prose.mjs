// Publisher's 2024 Free Rules spell descriptions compared with the local handbook extract.
export function spellProse(s){
  return s.split('\n').filter(line=>!/^Spells \([A-Z]\) ↑$|^[A-Z ’.,!?()-]{4,}$/.test(line.trim())).join('\n').trim()
    .replace('eff ects','effects')
    .replace('the spells ends','the spell ends')
    .replace('level about 1','level above 1')
    .replace('on failed save','on a failed save')
    .replace('Rend. Melee Attack: Bonus','Rend. Melee Attack Roll: Bonus');
}

// Apply the publisher's 2024 PHB Chapter 7 errata after extracting the earlier printing.
export function currentSpelling(name,source){
  const text=spellProse(source);
  const end='Any temporary HP from this transformation expire when the spell ends.';
  switch(name){
    case 'Conjure Elemental':
    case 'Conjure Minor Elementals':
      return text.replace(/increases by 2d8 for each spell slot/,'increases by 1d8 for each spell slot');
    case 'Conjure Fey':
      return text.replace(/increases by 2d12 for each spell slot/,'increases by 1d12 for each spell slot');
    case 'Animal Shapes':
      return text.replace(/The target gains a number of Temporary Hit Points equal to the Beast form’s Hit Points\. The transformation[\s\S]*$/,'Each target gains temporary HP based on the full HP of its first Beast form only. '+end+' The target can leave the form as a Bonus Action. Otherwise it lasts for the duration.');
    case 'Shapechange':
      return text.replace(/When you shape-shift, you gain a number of Temporary Hit Points[\s\S]*?Temporary Hit Points left\./,'You gain temporary HP equal to the HP of your first form when you cast this spell. Changing form again does not refresh them. '+end);
    case 'Polymorph':
      return text.replace(/(Hit Points of the Beast form\.) The spell ends early/,'$1 '+end+' The spell ends early');
    case 'True Polymorph':
      return text.replace(/The spell ends early on the target\s+if\s+it has no Temporary Hit Points left\./,end);
    default:return text;
  }
}
export const currentSchool=(name,school)=>name==='Flaming Sphere'?'Evocation':school;
