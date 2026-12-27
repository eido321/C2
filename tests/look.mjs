import {chromium} from '@playwright/test';
const browser=await chromium.launch({channel:'chrome'});
try {
const p=await browser.newPage();
p.on('pageerror',e=>console.log(e.message));
await p.goto(process.env.C2_QA_URL || 'http://127.0.0.1:4317');
await p.waitForTimeout(2400);
console.log((await p.locator('body').innerText()).slice(0,400),await p.locator('button').evaluateAll(bs=>bs.slice(0,22).map(b=>b.title||b.textContent)));
await p.evaluate(()=>localStorage.setItem('mythic_dark_mode','true'));
await p.reload(); await p.waitForTimeout(1300);
for(const width of [1366,390]){
 await p.setViewportSize({width,height:820});
 await p.waitForTimeout(500);
 console.log(width,await p.evaluate(()=>document.body.scrollWidth));
 await p.screenshot({path:'audit/'+process.argv[2]+width+'.png'});
}
}finally{await browser.close()}
