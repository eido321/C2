// Run with the English SRD 5.2.1 PDF from https://www.dndbeyond.com/srd
import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs';
import fs from 'node:fs';
const doc=await getDocument({data:new Uint8Array(fs.readFileSync(process.argv[2])),verbosity:0}).promise;
if(doc.numPages!==364) throw Error('Expected SRD 5.2.1');
const aliases={
 'Apparatus of the Crab':'Apparatus of Kwalish','Dragon Orb':'Orb of Dragonkind','Efficient Quiver':'Quiver of Ehlonna',
 'Feather Token':"Quaal's Feather Token",'Handy Haversack':"Heward's Handy Haversack",'Instant Fortress':"Daern's Instant Fortress",
 'Iron Bands':'Iron Bands of Bilarro','Marvelous Pigments':"Nolzur's Marvelous Pigments",'Mysterious Deck':'Deck of Many Things',
 'Will-o’-Wisp':"Will-o'-Wisp"
};
for(const [kind,start,end,size] of [['item',209,253,12],['creature',258,364,15]]){
 const index=JSON.parse(fs.readFileSync('src/data/'+kind+'Index.json'));
 const records={};
 let entry;
 for(let n=start;n<=end;n++){
  const page=await doc.getPage(n);
  const rows=[];
  for(const token of (await page.getTextContent()).items){
    const [x,y]=token.transform.slice(4);
    if(y<37||!token.str.trim())continue;
    const last=rows.at(-1);
    if(last&&Math.abs(last.y-y)<1&&x>=last.x&&(x>=310)===(last.x>=310)){
      last.text+=' '+token.str.trim();
    }else rows.push({x,y,size:token.height,text:token.str.trim()});
  }
  for(const row of rows){
    let text=row.text.normalize('NFKC').replace(/\b([SDCIW]) (tr|ex|on|nt|IS|ha)\b/g,'$1$2').replace(/\bWIS\b/g,'Wis');
    if(row.size===size && !['Traits','Actions'].includes(text)){
      if(text==='Amulet of Proof against Detection')text+=' and Location';
      if(text==='and Location')continue;
      const name=aliases[text]??text;
      if(!index.some(x=>x[0]===name)||records[name])throw Error(n+' '+name);
      entry=records[name]={page:n,title:text,body:''};
    }else if(row.size===18||row.size===26)entry=null;
    else if(entry){
      if(entry.body.endsWith('-')&&/^[a-z]/.test(text))entry.body=entry.body.slice(0,-1)+text;
      else entry.body+=(entry.body?'\n':'')+text;
    }
  }
 }
 if(Object.keys(records).length!==(kind==='creature'?330:258))throw Error('Incomplete SRD extraction');
 console.log(kind,Object.keys(records).length);
 for(const [name,, , ,ac,hp] of index){
  const body=records[name]?.body;
  if(!body) continue;
  if(kind==='creature'&&(!['Str','Dex','Con','Int','Wis','Cha','Speed','CR '].every(a=>body.includes(a))||!body.includes('AC '+ac+' ')||!body.includes('HP '+hp+' ')))throw Error('Check statistics for '+name);
 }
 fs.writeFileSync('src/data/'+kind+'Rules.json',JSON.stringify(records,null,2)+'\n');
}
