import React,{useEffect,useState,useRef} from 'react';
import {useDialog} from '@/lib/useDialog';
import {parseCharacterFromJsonText} from '@/lib/importCharacterJSON';
import {readRoster} from '@/lib/roster';
import type {Character} from '@/types';

export type Session={account:string|null;session?:string;revision?:number;characters?:Character[];configured?:boolean;clientId?:string;unavailable?:boolean};
export async function request(action:string,fields:Record<string,unknown>={}){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),20000);
 try{
  const res=await fetch('/api/account',{method:'POST',headers:{'Content-Type':'application/json','X-C2':'1'},credentials:'same-origin',signal:controller.signal,body:JSON.stringify({action,...fields})});
  const data=await res.json();
  if(!res.ok)throw Error(data.error||'Account request failed.');
  return data;
 }finally{clearTimeout(timer)}
}
export async function sessionInfo():Promise<Session>{
 if(location.protocol==='file:')return {account:null,unavailable:true};
 const data=await request('session');
 if(data.account)data.characters=data.characters.map((c:Character)=>parseCharacterFromJsonText(JSON.stringify(c)));
 return data;
}
type GoogleId={initialize:(v:{client_id:string;nonce:string}&({ux_mode:'redirect';login_uri:string}|{callback:(v:{credential:string})=>void}))=>void;renderButton:(el:HTMLElement,v:object)=>void};
function GoogleButton({clientId,login}:{clientId:string;login:(credential:string)=>void}){
 const root=useRef<HTMLDivElement>(null);
 const [error,setError]=useState(false);
 const callback=useRef(login);callback.current=login;
 useEffect(()=>{
   let live=true;
   const script=document.createElement('script');
   const sdk=()=> (window as any).google?.accounts?.id as GoogleId|undefined;
   async function render(){
     try{
       if(!live)return;const {nonce}=await request('challenge');
       if(!live||!root.current)return;
       const google=sdk();
       if(!google)throw Error();
       if(location.origin==='https://c2-characters.vercel.app'){
         google.initialize({client_id:clientId,nonce,ux_mode:'redirect',login_uri:location.origin+'/api/account'});
       }else{
         google.initialize({client_id:clientId,nonce,callback:r=>{if(live)callback.current(r.credential)}});
       }
       google.renderButton(root.current,{theme:'outline',size:'large',width:245});
     }catch{if(live)setError(true)}
   }
   if(sdk())void render();
   else{
     script.src='https://accounts.google.com/gsi/client';script.async=true;script.onload=render;
     script.onerror=()=>{if(live)setError(true)};document.head.appendChild(script);
   }
   return ()=>{live=false;script.remove()};
 },[clientId]);
 return error?<p>Google sign-in unavailable. Reload the page to retry.</p>:<div ref={root}/>;
}
function useAuth(pending=false){
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 async function auth(action:string,fields:Record<string,unknown>){
   if(busy||pending)return;
   setBusy(true);setError('');
   try{
    await request(action,fields);
    if(typeof BroadcastChannel!=='undefined'){const channel=new BroadcastChannel('c2-account-change');channel.postMessage('changed');channel.close();}
    location.reload();
   }catch(e){setError(e instanceof Error?e.message:'Sign-in failed.');setBusy(false)}
 }
 return {auth,busy,error,setError};
}
export function Login({session}:{session:Session|null}){
 const [register,setRegister]=useState(false);
 const {auth,busy,error,setError}=useAuth();
 const field="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base font-normal text-slate-950 focus:border-blue-700";
 const submit="w-full rounded-lg bg-[#203f77] py-3 font-semibold text-white hover:bg-[#172e58] disabled:opacity-60";
 return <main className="relative isolate grid min-h-dvh place-items-center overflow-hidden bg-[#101d35] px-4 py-8 text-sm text-slate-900" style={{backgroundImage:'radial-gradient(ellipse at 50% 90%,#587393,#1f395d 50%,#0b162b 100%)'}}>
   <svg aria-hidden="true" className="absolute inset-0 -z-10 h-full w-full" width="100%" height="100%">
     <defs><pattern id="stars" width="291" height="213" patternUnits="userSpaceOnUse">
       <path stroke="#ffdfa0" d="M42 44v10m-5-5h10" /><path stroke="#fff" opacity=".5" d="M152 151v6m-3-3h6"/>
       {Array.from({length:23},(_,i)=><circle key={i} cx={(i*i*43+22)%291} cy={(i*79+5)%213} r={i%3===0?1:.6} fill="white" opacity=".48"/>)}
     </pattern></defs><rect width="100%" height="100%" fill="url(#stars)"/>
   </svg>
   <svg aria-hidden="true" className="absolute bottom-0 -z-10 h-[42vh] w-full" viewBox="0 0 1440 400" preserveAspectRatio="none">
     <path fill="#1c3451" d="M0 157 180 45 210 87 244 78 530 310 875 288 1150 107 1192 115 1340 0 1440 99V400H0Z"/>
     <path fill="#34516f" d="m0 157 180-112-47 72 26-5-114 79zm1340-157-148 115 55-12-19 32 73-57z"/>
     <path fill="#11243f" d="M0 105 63 150 95 139 262 239 314 220 651 400H0ZM1440 65l-135 122-47-13-161 108-32-17-265 135h640Z"/>
     <path fill="#0b192e" d="M0 225 180 287 287 300 605 400H0ZM1440 213l-220 95-166 18-240 74h626Z"/>
   </svg>
   <section className="w-full max-w-[404px] rounded-2xl border border-amber-100 bg-[#fffdf8] px-6 py-7 shadow-2xl sm:px-9 sm:py-9">
    <div className="flex items-center justify-center gap-2.5 font-bold uppercase tracking-[.18em] text-[#795324]">
      <svg aria-hidden="true" width="32" height="36" viewBox="0 0 32 36" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"><path d="M16 1 31 10V26L16 35 1 26V10ZM16 6 5 24H27ZM1 10 16 6 31 10 27 24 16 35 5 24 1 10M16 1V6M1 26 5 24M27 24 31 26"/></svg>
      C2 Characters
    </div>
    <h1 className="mt-5 mb-2 text-center font-serif text-3xl font-bold text-[#172b4d]">{register?'Create an account':'Sign in'}</h1>
    {!session?<p role="status" className="text-center">Checking your session…</p>:!session.configured||session.unavailable?
      <div className="space-y-5 text-center"><p role="alert">We couldn’t reach the account service. Your characters haven’t been changed.</p>
      {location.protocol==='file:'?<a className="block underline" href="https://c2-characters.vercel.app/">Open C2 online</a>:<button className={submit} onClick={()=>location.reload()}>Try again</button>}</div>:
      <>
      <p className="mb-5 text-center text-slate-600">{register?'Your username will also work on C2 Whiteboard.':'Open your saved character sheets.'}</p>
      {session.clientId&&!register&&<>
        <div className="flex min-h-10 justify-center"><GoogleButton clientId={session.clientId} login={credential=>auth('google',{credential})}/></div>
        <div className="my-5 flex items-center gap-3 text-xs text-slate-600"><hr className="grow border-slate-300"/>or use your C2 username<hr className="grow border-slate-300"/></div>
      </>}
      <form className="space-y-4" onSubmit={e=>{e.preventDefault();void auth(register?'register':'login',Object.fromEntries(new FormData(e.currentTarget)))}}>
        <label className="block font-semibold">Username<input className={field} name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required minLength={3} maxLength={40}/></label>
        <label className="block font-semibold">Password<input type="password" className={field} name="password" autoComplete={register?'new-password':'current-password'} required minLength={register?8:1} maxLength={256}/></label>
        {register&&<p className="text-xs leading-5 text-slate-600">Use 3–40 letters, numbers, underscores or hyphens for your username and at least 8 characters for your password.</p>}
        {error&&<p role="alert" className="text-red-800">{error}</p>}
        <button className={submit} disabled={busy}>{busy?'Please wait…':register?'Create account':'Sign in'}</button>
      </form>
      <p className="mt-5 text-center">{register?'Already registered?':'New to C2?'} <button className="font-semibold text-[#203f77] underline underline-offset-2" disabled={busy} onClick={()=>{setRegister(!register);setError('')}}>{register?'Sign in':'Register'}</button></p>
      {session.clientId&&!register&&<p className="mt-4 text-center text-xs text-slate-600">Google and username accounts have separate rosters.</p>}
      </>}
   </section>
 </main>
}

type Props={session:Session;close:()=>void;characters:Character[];copy:(rows:Character[])=>void;pending:boolean};
export function Account({session,close,characters,copy,pending}:Props){
 const {auth,busy,error}=useAuth(pending);
 const dialog=useDialog(close,busy);
 const local=readRoster();
 const available=local.raw?local.list.filter(c=>!characters.some(x=>x.id===c.id)):[];
 const button='rounded-lg bg-accent text-white px-4 py-2 font-semibold disabled:opacity-50';
 return <div {...dialog} aria-label="Account" className="fixed inset-0 z-[700] flex items-center justify-center bg-black/60 p-4">
   <div className="max-h-full overflow-auto rounded-2xl bg-surface text-ink shadow-xl p-5 w-full max-w-sm space-y-4 text-sm">
    <div className="flex items-center justify-between gap-3"><h2 className="font-bold text-lg">Account</h2>
      <button disabled={busy} className="underline" onClick={close}>Close</button></div>
    <p className="break-all">Signed in as <strong>{session.account}</strong></p>
      <p>{characters.length} characters · {pending?'Waiting for a successful save':'Saved in the account database'}</p>
      {local.error?<p>{local.error}</p>:available.length>0&&<>
        <p>Copy guest characters into this account? Originals stay on this browser. Matching IDs are skipped.</p>
        <ul className="max-h-28 overflow-auto">{available.map(c=><li key={c.id}>{c.name} · {c.class} {c.level}</li>)}</ul>
        <button className={button} disabled={pending||busy} onClick={()=>{copy(available);close()}}>Copy {available.length} local character{available.length===1?'':'s'}</button>
      </>}
      <button className="block underline disabled:opacity-50" disabled={pending||busy} onClick={()=>auth('logout',{session:session.session})}>Sign out</button>
    {error&&<p role="alert" className="text-red-600">{error}</p>}
   </div>
 </div>
}
