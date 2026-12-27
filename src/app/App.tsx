import {Account,Login,request,sessionInfo,type Session} from './Account';
import React, { useState, useEffect } from 'react';
import { Character, INITIAL_CHARACTER } from '@/types';
import { Sidebar } from '@/components/layout/Sidebar';
import { CharacterSheet } from '@/components/sheet/CharacterSheet';
import { CharacterCreationWizard } from '@/components/creation/CharacterCreationWizard';
import { cn } from '@/lib/utils';
import { exportCharacterPDF } from '@/lib/exportCharacterPDF';
import { exportCharacterJSON } from '@/lib/exportCharacterJSON';
import { downloadRoster, preference, readRoster, remember, rosterKey, saveRoster } from '@/lib/roster';

export default function App() {
  const [session,setSession]=useState<Session|null>(null);
  useEffect(()=>{
    let live=true;
    sessionInfo().then(v=>{if(live)setSession(v)}).catch(()=>{if(live)setSession({account:null,unavailable:true})});
    return ()=>{live=false};
  },[]);
  useEffect(()=>{
    if(!session?.account)return;
    let live=true;
    const check=async()=>{
      if(document.hidden)return;
      try{
        const result=await request('check',{session:session.session});
        if(live && result.valid===false)setSession({account:null,configured:true,clientId:session.clientId});
      }catch{/* A transient outage shouldn't discard in-progress edits. */}
    };
    const restore=(e:PageTransitionEvent)=>{if(e.persisted)void check()};
    document.addEventListener('visibilitychange',check);
    window.addEventListener('pageshow',restore);
    const timer=setInterval(check,120000);
    return ()=>{live=false;clearInterval(timer);document.removeEventListener('visibilitychange',check);window.removeEventListener('pageshow',restore)};
  },[session]);
  if(!session?.account || !session.session || !Array.isArray(session.characters))return <Login session={session}/>;
  return <Sheet session={session}/>;
}

export function Sheet({session}:{session:Session}){
  const online=!!session.account;
  const [initial] = useState(()=>online?{list:session.characters!,raw:null,error:''}:readRoster());
  const [accountOpen,setAccountOpen]=useState(false);
  const [pending,setPending]=useState(false);
  const revision=React.useRef(session.revision??0);
  const queued=React.useRef<Character[]|null>(null);
  const saving=React.useRef(false);
  const paused=React.useRef(false);
  const activeKey=online?'c2_active_'+session.session:'mythic_active_id';
  const [characters, setCharacters] = useState(initial.list);
  const [problem, setProblem] = useState(initial.error);
  const [deleted, setDeleted] = useState<Character | null>(null);
  const snapshot = React.useRef(initial.raw);
  const [activeId, setActiveId] = useState(() => {
    const saved = preference(activeKey);
    return characters.find(c => c.id === saved)?.id ?? characters[0]?.id ?? '';
  });

  const [isMinimized, setIsMinimized] = useState(true);
  const [showWizard, setShowWizard] = useState(false);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return preference('mythic_dark_mode') === 'true';
  });

  const [accentColor, setAccentColor] = useState<string>(() => {
    return preference('mythic_accent_color') || '#2563eb';
  });

  const flush=React.useCallback(async()=>{
    if(saving.current||!queued.current)return;
    saving.current=true;
    try{
      while(queued.current){
        const rows=queued.current;
        const saved=await request('save',{characters:rows,session:session.session,revision:revision.current});
        revision.current=saved.revision;
        if(queued.current===rows)queued.current=null;
      }
      setPending(false);setProblem('');paused.current=false;
    }catch(error){
      paused.current=true;
      setProblem(error instanceof Error?error.message:'Database save failed.');
    }finally{saving.current=false}
  },[session]);
  React.useLayoutEffect(()=>{
    if(!online||characters===initial.list)return;
    queued.current=characters;setPending(true);
    if(paused.current)return;
    const timer=setTimeout(()=>void flush(),300);
    return ()=>clearTimeout(timer);
  },[characters,initial,online,flush]);
  useEffect(()=>{
    const leave=(e:BeforeUnloadEvent)=>{if(queued.current){e.preventDefault();e.returnValue=true}};
    const hide=()=>{if(document.hidden&&!paused.current)void flush()};
    const change=()=>{
      if(!queued.current&&!problem)location.reload();
      else {setAccountOpen(false);setProblem('The account changed in another tab. Download your edits before reloading.')}
    };
    const channel=typeof BroadcastChannel!=='undefined'?new BroadcastChannel('c2-account-change'):null;
    channel?.addEventListener('message',change);
    window.addEventListener('beforeunload',leave);
    document.addEventListener('visibilitychange',hide);
    return ()=>{channel?.close();window.removeEventListener('beforeunload',leave);document.removeEventListener('visibilitychange',hide)};
  },[flush,problem]);
  const persist = React.useCallback(() => {
    if(online)return;
    if (initial.error || characters === initial.list) return;
    try {
      snapshot.current = saveRoster(snapshot.current, characters);
      setProblem('');
    } catch (error) {
      setProblem(error instanceof Error && error.message.startsWith('Characters changed')
        ? error.message : 'Save failed. Check browser storage or download a backup before closing.');
    }
  }, [characters, initial]);
  React.useLayoutEffect(persist, [persist]);
  useEffect(() => {
    if(online)return;
    const changed = (e: StorageEvent) => {
      if ((e.key === rosterKey || e.key === null) && e.newValue !== snapshot.current)
        setProblem('Storage changed in another tab. Reload before editing.');
    };
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, []);

  useEffect(() => {
    if (!initial.error) remember(activeKey, activeId);
  }, [activeId]);

  useEffect(() => {
    remember('mythic_dark_mode', String(darkMode));
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  useEffect(() => {
    remember('mythic_accent_color', accentColor);
    document.documentElement.style.setProperty('--color-accent', accentColor);
  }, [accentColor]);

  const activeCharacter = characters.find(c => c.id === activeId) || characters[0];

  const handleUpdate = (updated: Character) => {
    setCharacters(prev => prev.map(c => c.id === updated.id ? updated : c));
  };

  const handleAdd = () => {
    const newChar = { 
      ...INITIAL_CHARACTER, 
      id: Math.random().toString(36).substr(2, 9),
      name: 'New Hero ' + (characters.length + 1)
    };
    setCharacters(prev => [...prev, newChar]);
    setActiveId(newChar.id);
  };

  const handleWizardConfirm = (character: Character) => {
    setCharacters(prev => [...prev, character]);
    setActiveId(character.id);
    setShowWizard(false);
  };

  const handleWizardBlank = () => {
    handleAdd();
    setShowWizard(false);
  };

  const handleDelete = (id: string) => {
    const target = characters.find(c => c.id === id);
    if (!target || !window.confirm('Delete ' + target.name + (online?' from this account?':' from this browser?'))) return;
    setDeleted(target);
    const remaining = characters.filter(c => c.id !== id);
    setCharacters(remaining);
    if (activeId === id) setActiveId(remaining[0]?.id ?? '');
  };

  const [exporting, setExporting] = useState(false);

  const handleExportPdf = async () => {
    if (exporting || !activeCharacter) return;
    setExporting(true);
    try {
      await exportCharacterPDF(activeCharacter);
    } catch (error) {
      window.alert('PDF export failed. Try a JSON backup instead.');
    } finally {
      setExporting(false);
    }
  };

  const handleExportJson = () => {
    if (!activeCharacter) return;
    exportCharacterJSON(activeCharacter);
  };

  return (
    <div className={cn(
      "min-h-screen bg-bg transition-all duration-300",
      isMinimized ? "pl-16" : "pl-64"
    )}>
      {problem && <div role="alert" className="sticky top-0 z-[500] p-3 bg-red-900 text-white">
        {problem} Autosave paused.
        {!initial.error && <button className="underline mx-3" onClick={online?()=>void flush():persist}>Retry</button>}
        {(!initial.error || initial.raw !== null) && <button className="underline mx-3" onClick={() => downloadRoster(initial.error ? initial.raw! : JSON.stringify(characters))}>Download roster</button>}
        <button className="underline" onClick={() => { if (confirm('Reload and discard any unsaved edits?')) {queued.current=null;location.reload();} }}>Reload</button>
      </div>}
      {deleted && <div role="status" className="p-3 bg-surface">
        Deleted {deleted.name}. <button className="underline" onClick={() => {
          setCharacters(prev => [...prev, deleted]); setActiveId(deleted.id); setDeleted(null);
        }}>Undo deletion</button>
      </div>}
      {accountOpen&&<Account session={session} close={()=>setAccountOpen(false)} pending={pending||!!problem}
        characters={characters} copy={rows=>{setCharacters([...characters,...rows]);if(!characters.length)setActiveId(rows[0].id)}}/>}
      {online&&<div role="status" className="no-print bg-slate-900 px-3 py-1.5 text-xs text-white flex gap-3 justify-end">
        <button className="truncate underline" onClick={()=>setAccountOpen(true)}>{session.account}</button>
        <span className="shrink-0">{problem?'Unsaved':pending?'Saving…':'Saved'}</span>
        {!characters.length&&preference(rosterKey)&&readRoster().list.length>0&&<button className="underline" onClick={()=>setAccountOpen(true)}>Copy local characters</button>}
      </div>}
      <Sidebar openAccount={()=>setAccountOpen(true)} signedIn={online} onUpdate={handleUpdate}
        characters={characters}
        activeId={activeId}
        onSelect={setActiveId}
        onAdd={() => initial.error ? window.alert('Restore browser storage before adding characters.') : setShowWizard(true)}
        onDelete={handleDelete}
        onExportPdf={handleExportPdf}
        onExportJson={handleExportJson}
        exporting={exporting}
        isMinimized={isMinimized}
        setIsMinimized={setIsMinimized}
      />

      {showWizard && (
        <CharacterCreationWizard
          onConfirm={handleWizardConfirm}
          onBlank={handleWizardBlank}
          onClose={() => setShowWizard(false)}
        />
      )}
      
      <main className="p-2 sm:p-4 md:p-6">
        {activeCharacter ? (
          <CharacterSheet key={activeCharacter.id}
            character={activeCharacter}
            onUpdate={handleUpdate}
            darkMode={darkMode}
            setDarkMode={setDarkMode}
            accentColor={accentColor}
            setAccentColor={setAccentColor}
          />
        ) : (
          <div className="flex flex-col items-center justify-center min-h-[70vh] gap-6 text-center select-none">
            <div className="text-7xl opacity-20">⚔️</div>
            <div>
              <p className="text-2xl font-black text-muted/40 tracking-tight">No characters yet</p>
              <p className="text-sm text-muted/30 mt-1">Press <span className="font-bold">+</span> in the sidebar to create one</p>
            </div>
          </div>
        )}
      </main>
      
      {/* Footer / Credits */}
      <footer className="max-w-5xl mx-auto px-8 pb-12 text-muted text-[10px] uppercase font-bold tracking-widest text-center">
        C2 &copy; 2026 • Designed for the Bold
      </footer>
    </div>
  );
}

