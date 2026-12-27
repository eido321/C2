import {test,expect} from '@playwright/test';
import express from 'express';
import {PGlite} from '@electric-sql/pglite';
import {accounts} from '../server/accounts.mjs';

let pg,server,origin;
test.beforeAll(async()=>{
 pg=new PGlite();
 await pg.exec('CREATE TABLE wb_users (id uuid PRIMARY KEY, username text UNIQUE NOT NULL, salt text NOT NULL, hash text NOT NULL)');
 const db={query:(s,p)=>pg.query(s,p).then(r=>r.rows),transaction:queries=>Promise.all(queries)};
 const app=express();
 const verify=async(id,audience)=>{
   if(audience!=='test-id'||id==='invalid')throw Error();
   return {sub:'verified-provider-id',email:'player@example.test',email_verified:true,nonce:id};
 };
 app.use('/api/account',accounts({db,clientId:'test-id',verify,origin:''}));
 app.use(express.static('dist'));
 await new Promise(resolve=>{server=app.listen(0,'127.0.0.1',resolve)});
 origin='http://127.0.0.1:'+server.address().port;
});
test.afterAll(async()=>{server?.close();await pg?.close()});
const btn=(p,name)=>p.getByRole('button',{name,exact:typeof name==='string'});
const account=async p=>{await btn(p,'Account').click()};
const character=p=>p.getByLabel('Character name',{exact:true});
const saved=async p=>expect(p.getByText('Saved',{exact:true})).toBeVisible();
async function open(p){
 await p.route('https://accounts.google.com/**',r=>r.fulfill({contentType:'text/javascript',body:'window.google={accounts:{id:{initialize(){},renderButton(){}}}}'}));
 await p.goto(origin);
 await expect(btn(p,'Sign in')).toBeVisible();
 await expect(character(p)).toHaveCount(0);
}
async function auth(p,user,register=false){
 if(register)await btn(p,'Register').click();
 await p.getByLabel('Username',{exact:true}).fill(user);
 if(register)await expect(p.getByLabel('Password',{exact:true})).toHaveAttribute('minlength','8');
 await p.getByLabel('Password',{exact:true}).fill('8letters');
 await btn(p,register?'Create account':'Sign in').click();
 await saved(p);
}
test('registration, guest copy, autosave, sign-out, isolation, remote reload and conflict',async({page:p,browser})=>{
 await open(p);
 await p.evaluate(()=>localStorage.setItem('mythic_characters',JSON.stringify([{id:'guest-ranger',name:'Guest ranger',level:1,class:'Ranger'}])));
 await p.reload();await expect(btn(p,'Sign in')).toBeVisible();await expect(character(p)).toHaveCount(0);
 await auth(p,'test_ranger',true);
 await expect(p.getByText('No characters yet')).toBeVisible();
 await account(p);await btn(p,'Copy 1 local character').click();
 await expect(character(p)).toHaveValue('Guest ranger');
 await character(p).fill('Account ranger');await saved(p);
 await p.reload();await expect(character(p)).toHaveValue('Account ranger');
 const other=await browser.newPage();await open(other);
 await auth(other,'test_ranger');
 await expect(character(other)).toHaveValue('Account ranger');
 await character(other).fill('Remote ranger');await saved(other);
 await character(p).fill('Stale edit');
 await expect(p.getByRole('alert')).toContainText('Another tab or device');
 await expect(btn(p,'Download roster')).toBeVisible();
 await p.close();
 await account(other);await btn(other,'Sign out').click();
 await expect(btn(other,'Sign in')).toBeVisible();await expect(character(other)).toHaveCount(0);
 await auth(other,'second_player',true);
 await expect(other.getByText('No characters yet')).toBeVisible();
 await account(other);await btn(other,'Sign out').click();
 await expect(btn(other,'Sign in')).toBeVisible();await expect(character(other)).toHaveCount(0);
 await auth(other,'test_ranger');
 await expect(character(other)).toHaveValue('Remote ranger');
 await other.close();
});
test('Google verification boundary, session binding, invalid credentials and sign-out',async({request:r})=>{
 const post=(data,from=origin)=>r.post(origin+'/api/account',{headers:{Origin:from,'X-C2':'1'},data});
 expect((await post({action:'register',username:'seven',password:'1234567'})).status()).toBe(400);
 expect((await post({action:'save'})).status()).toBe(401);
 expect((await post({action:'session'},'https://elsewhere.invalid')).status()).toBe(403);
 expect((await post({action:'login',username:'test_ranger',password:'bad'})).status()).toBe(401);
 await post({action:'challenge'});
 expect((await post({action:'google',credential:'invalid'})).status()).toBe(401);
 await post({action:'challenge'});
 expect((await post({action:'google',credential:'wrong-nonce'})).status()).toBe(401);
 const {nonce}=await (await post({action:'challenge'})).json();
 const login=await post({action:'google',credential:nonce});
 expect(login.ok()).toBeTruthy();
 expect(login.headers()['set-cookie']).toContain('HttpOnly');
 const s=await (await post({action:'session'})).json();
 expect(s.account).toBe('player@example.test');
 expect((await post({action:'save',characters:[],revision:0,session:'stale'})).status()).toBe(401);
 expect((await post({action:'save',characters:[{id:'bad'}],revision:0,session:s.session})).status()).toBe(400);
 expect((await post({action:'save',characters:[],revision:0,session:s.session})).ok()).toBeTruthy();
 await post({action:'logout',session:s.session});
 expect((await (await post({action:'session'})).json()).account).toBeNull();
});

test('Google redirect checks CSRF, binds the nonce and returns to the signed-in roster',async({request:r})=>{
 const url=origin+'/api/account';
 const post=action=>r.post(url,{headers:{Origin:origin,'X-C2':'1'},data:{action}});
 const form=(credential,csrf='match')=>r.post(url,{form:{credential,g_csrf_token:csrf,action:'register'},maxRedirects:0});
 const {nonce}=await (await post('challenge')).json();
 expect((await form(nonce)).status()).toBe(403);

 const state=await r.storageState();
 state.cookies.push({...state.cookies.find(c=>c.name==='c2_session_nonce'),name:'g_csrf_token',value:'match'});
 const {request}=await import('@playwright/test');
 const browser=await request.newContext({storageState:state});
 try{
   const send=(credential,csrf='match')=>browser.post(url,{form:{credential,g_csrf_token:csrf,action:'register'},maxRedirects:0});
   expect((await send(nonce,'wrong')).status()).toBe(403);
   expect((await send('wrong-nonce')).status()).toBe(401);
   expect((await send(nonce)).status()).toBe(403);
   const api=action=>browser.post(url,{headers:{Origin:origin,'X-C2':'1'},data:{action}});
   const fresh=await (await api('challenge')).json();
   const login=await send(fresh.nonce);
   expect(login.status()).toBe(303);
   expect(login.headers().location).toBe('/');
   expect((await (await api('session')).json()).account).toBe('player@example.test');
   expect((await send(fresh.nonce)).status()).toBe(403);
 }finally{await browser.dispose()}
});

test('login gate blocks unauthenticated, failed and expired sessions',async({page:p})=>{
 await p.setViewportSize({width:360,height:740});
 await open(p);
 await expect(btn(p,'New character')).toHaveCount(0);
 await expect(btn(p,'Rules')).toHaveCount(0);
 expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
 await p.getByLabel('Username').fill('missing_player');
 await p.getByLabel('Password').fill('bad-login');
 await btn(p,'Sign in').click();
 await expect(p.getByRole('alert')).toContainText('Incorrect');
 await expect(character(p)).toHaveCount(0);
 await auth(p,'gate_player',true);
 await p.context().clearCookies();
 await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
 await expect(btn(p,'Sign in')).toBeVisible();
 await expect(btn(p,'New character')).toHaveCount(0);
 await p.route('**/api/account',r=>r.abort());
 await p.reload();
 await expect(btn(p,'Try again')).toBeVisible();
 await expect(btn(p,'New character')).toHaveCount(0);
});