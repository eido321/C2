import express from 'express';
import {randomBytes,randomUUID,createHash,scrypt as derive,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {readFileSync,existsSync} from 'node:fs';
import {parse} from 'dotenv';
import {neon} from '@neondatabase/serverless';
import {OAuth2Client} from 'google-auth-library';

const file=join(homedir(),'.c2','regular.env');
const env={...(existsSync(file)?parse(readFileSync(file)):{}),...process.env};
const digest=value=>createHash('sha256').update(value).digest('hex');
const token=()=>randomBytes(32).toString('hex');
const scrypt=promisify(derive);
const google=new OAuth2Client();
export function connection(){
 const url=env.C2_DATABASE_URL||env.POSTGRES_URL||env.DATABASE_URL;
 return url?neon(url):null;
}
export async function initialize(db){
 const columns=await db.query("SELECT column_name FROM information_schema.columns WHERE table_name='wb_users' AND table_schema='public'");
 if(!['id','username','salt','hash'].every(k=>columns.some(c=>c.column_name===k)))throw Error('Missing Whiteboard account schema');
 await db.transaction([
  db.query('CREATE TABLE IF NOT EXISTS c2_rosters (owner text PRIMARY KEY, revision integer NOT NULL, characters jsonb NOT NULL, modified timestamptz NOT NULL DEFAULT now())'),
  db.query('CREATE TABLE IF NOT EXISTS c2_sessions (token text PRIMARY KEY, owner text NOT NULL, label text NOT NULL, expires timestamptz NOT NULL)'),
  db.query('CREATE TABLE IF NOT EXISTS c2_limits (bucket text PRIMARY KEY, attempts integer NOT NULL, expires timestamptz NOT NULL)')
 ]);
}
async function verifyGoogle(idToken,audience){
 const ticket=await google.verifyIdToken({idToken,audience});
 return ticket.getPayload();
}
export function accounts({db=connection(),clientId=env.GOOGLE_CLIENT_ID||'',verify=verifyGoogle,origin=env.C2_ORIGIN}={}){
 const api=express();
 api.disable('x-powered-by');
 const secure=!!process.env.VERCEL||!!origin?.startsWith('https://');
 const cookie=secure?'__Host-c2_session':'c2_session';
 let ready;
 const readCookie=(req,k)=>req.headers.cookie?.split(/;\s*/).find(x=>x.startsWith(k+'='))?.slice(k.length+1);
 const retry=(res,status)=>res.status(status).type('html').send('<p>Google sign-in could not be verified. Return to C2 and reopen Account to try again.</p><a href="/">Return to C2</a>');
 const parseGoogle=express.urlencoded({extended:false,limit:'20kb',parameterLimit:16});
 api.use((req,res,next)=>{
  res.setHeader('Cache-Control','no-store');
  const host=req.headers.host||'';
  const expected=origin||(process.env.VERCEL&&host?'https://'+host:null)||(/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)?'http://'+host:null);
  // GIS redirect posts a form. Never dispatch an action supplied by the form.
  if(expected && clientId && req.method==='POST' && req.is('application/x-www-form-urlencoded')){
    return parseGoogle(req,res,err=>{
      const csrf=readCookie(req,'g_csrf_token');
      if(err||!csrf||csrf!==req.body?.g_csrf_token||!readCookie(req,cookie+'_nonce'))return retry(res,403);
      res.locals.googleRedirect=true;
      req.body={action:'google',credential:req.body.credential};
      next();
    });
  }
  if(!expected||req.headers.origin!==expected||req.headers['x-c2']!=='1'||req.method!=='POST'||!req.is('application/json'))
    return res.status(403).json({error:'Use the configured C2 address.'});
  next();
 });
 api.use(express.json({limit:'12mb'}));
 api.post('/',async(req,res,next)=>{
  try{
   const fail=(status,error)=>res.locals.googleRedirect?retry(res,status):res.status(status).json({error});
   const {action,username,password,credential,revision,characters,session}=req.body;
   const getCookie=k=>readCookie(req,k);
   const raw=getCookie(cookie);
   const hash=raw&&/^[a-f0-9]{64}$/.test(raw)?digest(raw):'';
   const setCookie=(key,value,seconds)=>res.cookie(key,value,{httpOnly:true,sameSite:secure&&key===cookie+'_nonce'?'none':'lax',secure,path:'/',maxAge:seconds*1000});
   if(action==='session'&&!hash)return res.json({account:null,configured:!!db,clientId});
   if(!db)return fail(503,'The account database is not configured.');
   if(action==='challenge'&&clientId){
    const nonce=token();setCookie(cookie+'_nonce',nonce,300);
    return res.json({nonce});
   }
   ready??=initialize(db).catch(e=>{ready=undefined;throw e});
   await ready;
   const q=(sql,args=[])=>db.query(sql,args);
   if(['register','login','google'].includes(action)){
    const ip=digest((process.env.VERCEL && req.headers['x-vercel-forwarded-for'])||req.socket.remoteAddress||'unknown');
    await q('DELETE FROM c2_limits WHERE expires<=now()');
    const [limit]=await q("INSERT INTO c2_limits VALUES ($1,1,now()+interval '10 minutes') ON CONFLICT(bucket) DO UPDATE SET attempts=c2_limits.attempts+1 RETURNING attempts",[ip]);
    if(limit.attempts>60)return fail(429,'Too many attempts. Wait ten minutes.');
    let owner,label;
    if(action==='google'){
     const nonce=getCookie(cookie+'_nonce');
     setCookie(cookie+'_nonce','',0);
     if(!clientId||!nonce||typeof credential!=='string'||credential.length>10000)return fail(400,'Restart Google sign-in.');
     const profile=await verify(credential,clientId).catch(()=>null);
     if(!profile?.sub||profile.nonce!==nonce||!profile.email_verified)return fail(401,'Google could not verify this sign-in.');
     owner='google:'+profile.sub;label=profile.email;
    }else{
     const name=typeof username==='string'?username.trim().toLowerCase():'';
     if(!/^[a-z0-9_-]{3,40}$/.test(name)||typeof password!=='string'||password.length>256||!password)
       return fail(400,'Use a Whiteboard username and password.');
     if(action==='register'){
      if(password.length<8)return fail(400,'Choose a password of at least 8 characters.');
      const salt=randomBytes(16).toString('hex');
      const derived=(await scrypt(password,salt,64)).toString('hex');
      const [created]=await q('INSERT INTO wb_users(id,username,salt,hash) VALUES ($1,$2,$3,$4) ON CONFLICT(username) DO NOTHING RETURNING id',[randomUUID(),name,salt,derived]);
      if(!created)return fail(409,'That username is already registered. Sign in or choose another.');
      owner=created.id;
     }else{
      const [user]=await q('SELECT id,salt,hash FROM wb_users WHERE username=$1',[name]);
      const key=await scrypt(password,user?.salt||'absent-account',64);
      if(!user||!timingSafeEqual(key,Buffer.from(user.hash,'hex')))return fail(401,'Incorrect username or password.');
      owner=user.id;
     }
     label=name;
    }
    const sid=token();
    await q('DELETE FROM c2_sessions WHERE expires<=now() OR token=$1',[hash]);
    await q("INSERT INTO c2_sessions VALUES ($1,$2,$3,now()+interval '14 days')",[digest(sid),owner,label]);
    setCookie(cookie,sid,14*86400);
    if(res.locals.googleRedirect)return res.redirect(303,'/');
    return res.json({ok:true});
   }
   const [user]=hash?await q('SELECT owner,label FROM c2_sessions WHERE token=$1 AND expires>now()',[hash]):[];
   if(action==='check')return res.json({valid:!!user && session===digest(hash)});
   if(action==='session'){
    if(!user)return res.json({account:null,configured:true,clientId});
    const [row]=await q('SELECT revision,characters FROM c2_rosters WHERE owner=$1',[user.owner]);
    return res.json({account:user.label,session:digest(hash),revision:row?.revision??0,characters:row?.characters??[],configured:true,clientId});
   }
   if(!user||session!==digest(hash))return fail(401,'Account changed or session expired. Download your edits before reloading.');
   if(action==='logout'){
    await q('DELETE FROM c2_sessions WHERE token=$1',[hash]);setCookie(cookie,'',0);
    return res.json({ok:true});
   }
   if(action!=='save'||!Number.isSafeInteger(revision)||revision<0||!Array.isArray(characters)||
     characters.some(c=>!c||typeof c.id!=='string'||!c.id||typeof c.name!=='string'||!Number.isInteger(c.level)||c.level<1||c.level>20||!c.hp||!c.spellcasting)||
     new Set(characters.map(c=>c.id)).size!==characters.length)return fail(400,'Invalid character list. Download a backup.');
   const values=[user.owner,JSON.stringify(characters)];
   const [saved]=revision===0?
    await q('INSERT INTO c2_rosters(owner,revision,characters) VALUES ($1,1,$2::jsonb) ON CONFLICT DO NOTHING RETURNING revision',values):
    await q('UPDATE c2_rosters SET characters=$2::jsonb,revision=revision+1,modified=now() WHERE owner=$1 AND revision=$3 RETURNING revision',[...values,revision]);
   if(!saved)return fail(409,'Another tab or device saved first. Download your edits before reloading.');
   res.json(saved);
  }catch(error){next(error)}
 });
 api.use((err,req,res,next)=>{
   res.status(err.status===413?413:503).json({error:err.status===413?'Roster exceeds 12 MB. Download a backup.':'Account service unavailable. Please retry.'});
 });
 return api;
}
