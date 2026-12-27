import {chromium} from '@playwright/test';
import {randomBytes} from 'node:crypto';
import {connection} from '../server/accounts.mjs';
const url='https://c2-characters.vercel.app';
const db=connection();
const username='c2smoke_'+randomBytes(10).toString('hex');
const password=randomBytes(6).toString('base64url');
const browser=await chromium.launch({channel:'chrome',headless:true});
let created=false;
try{
 const login=async(register)=>{
  const p=await browser.newPage();
  p.setDefaultTimeout(16000);
  p.on('response',r=>{if(r.url().endsWith('/api/account'))console.log('account response',r.status())});
  await p.goto(url);
  const btn=name=>p.getByRole('button',{name,exact:typeof name==='string'});
  const hero=p.getByLabel('Character name',{exact:true});
  await hero.fill('Guest only');
  await btn('Account').click();
  if(register)await btn('Register').click();
  await p.getByLabel('Username',{exact:true}).fill(username);
  await p.getByLabel('Password',{exact:true}).fill(password);
  const res=p.waitForResponse(r=>r.url().endsWith('/api/account')&&r.request().postDataJSON().action===(register?'register':'login'));
  await btn(register?'Create account':'Sign in').click();
  if(!(await res).ok())throw Error('Sign-in request failed');
  if(register)created=true;
  await p.getByText('Saved',{exact:true}).waitFor();
  return {p,btn,hero};
 };
 const {p,btn,hero}=await login(true);
 await btn('Account').click();await btn('Copy 1 local character').click();
 await hero.fill('Hosted test hero');
 await p.getByText('Saved',{exact:true}).waitFor();
 await btn('Account').click();await btn('Sign out').click();
 await p.getByText('Saved',{exact:true}).waitFor({state:'hidden'});
 await hero.waitFor();
 if(await hero.inputValue()!=='Guest only')throw Error('guest check');
 const remote=await login(false);
 if(await remote.hero.inputValue()!=='Hosted test hero')throw Error('remote save');
 await remote.p.reload();await remote.hero.waitFor();
 if(await remote.hero.inputValue()!=='Hosted test hero')throw Error('reload');
 console.log('PASS guest, register, copy, save, sign out, second browser login, reload');
}catch(e){console.log('FAIL',e.name,e.message.split('\n')[0].slice(0,90));process.exitCode=1}
finally{
 await browser.close();
 if(created){
  const [test]=await db.query('SELECT id FROM wb_users WHERE username=$1',[username]);
  if(test){
   await db.transaction([db.query('DELETE FROM c2_sessions WHERE owner=$1',[test.id]),db.query('DELETE FROM c2_rosters WHERE owner=$1',[test.id]),db.query('DELETE FROM wb_users WHERE id=$1 AND username=$2',[test.id,username])]);
   console.log('Temporary fixture removed');
  }
 }
}
