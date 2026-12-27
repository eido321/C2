// Pass a path to the 752-page D&D Beyond 2024 PHB print. No book text is exported.
import fs from 'node:fs';
import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs';
const spells=JSON.parse(fs.readFileSync('src/data/spellListPhb2024.json','utf8'));
const doc=await getDocument({data:new Uint8Array(fs.readFileSync(process.argv[2])),verbosity:0}).promise;
if(doc.numPages!==752)throw Error('Expected the project edition of the handbook');
const clean=s=>s.normalize('NFKC').toLowerCase().replace(/[–−]/g,'-').replace(/[^a-z0-9+\x00-]/g,'');
const pages=[];
let blob='';
for(let n=454;n<=646;n++){
 const page=await doc.getPage(n);
 const items=(await page.getTextContent()).items;
 const text=items.filter(x=>x.str&&x.transform[5]>23&&x.transform[5]<812).map(x=>x.str).join(' ');
 pages.push({page:n,offset:blob.length});
 blob+=clean(text).replace(/(?:aberrantspiritbeholderkin|celestialspiritavenger|constructspiritstone|fiendishspiritdevil|undeadspiritghostly|arangercastssummonfeyconjuringafumingfeyspirittoconfrontamaraudingmerrowartistjosephweston)/g,'');page.cleanup();
}
const refs=JSON.parse(fs.readFileSync('tests/handbook-check.json','utf8'));
const results=refs.map(name=>{
 const spell=spells.find(s=>s.name===name);
 const body=clean(spell.description);
 const i=blob.indexOf(body);
 // Some fonts encode a ligature as a single missing glyph. Match only the printed
 // ligature position, using the project's text extraction for the candidate letters.
 const pageAt=pos=>pages.findLast(p=>p.offset<=pos)?.page;
 if(i>=0)return {name,from:pageAt(i),to:pageAt(i+body.length-1),match:true};
 const pattern=spell.description.toLowerCase().split(/\s+/).map(word=>clean(word).replaceAll('+','\\+').replace(/ffi|ffl|fi|fl|ff/g,seq=>'('+seq+'|\\x00)')).join('');
 const hit=new RegExp(pattern).exec(blob);
 if(hit)return {name,from:pageAt(hit.index),to:pageAt(hit.index+hit[0].length-1),match:true,ligatures:hit[0].split('\x00').length-1};
 const j=blob.indexOf(body.slice(0,45));
 let k=0;while(k<body.length&&body[k]===blob[j+k])k++;
 return {name,from:pageAt(j),match:false,offset:k};
});
console.log(JSON.stringify(results));
if(results.some(r=>!r.match))process.exitCode=1;
