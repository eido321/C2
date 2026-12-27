import {slotCapacity,setSlotTotal} from '@/lib/slotRows';
import {pdfCheck, pdfText, type BlockViewProps} from './shared';

export function SpellSlotsBlock({block,editing,update}:BlockViewProps<'spellSlots'>) {
  const {rows,levels=9}=block.content;
  const half=levels===5;
  return <div className="slot-card">
    <h3>Spell Slots</h3>
    <div className={half?"slot-columns half":"slot-columns"}>{(half?[0,3]:[0,3,6]).map(start=><div className="slot-column" key={start}>
      <span/><small>Total</small><small>Expended</small>
      {rows.slice(start,Math.min(start+3,levels)).map((row,j)=>{
        const i=start+j;
        return <div className="contents" key={i}>
          <b>Level {i+1}</b>
          {editing && !block.locked ? <input type="number" aria-label={'Level '+(i+1)+' total'} min={0} max={slotCapacity[i]} value={row.total || ''}
            onPointerDown={e=>e.stopPropagation()} onChange={e=>update({rows:rows.map((r,k)=>k===i?setSlotTotal(r,i,Number(e.target.value)):r)})}/> : <span {...pdfText('total'+i)} className="slot-total">{row.total || ''}</span>}
          <span className="slot-marks">{row.used.map((used,k)=><button key={k} {...pdfCheck('used'+i+'_'+k,used,'diamond')} disabled={block.locked || k>=row.total} aria-pressed={used}
            aria-label={'Level '+(i+1)+' slot '+(k+1)} onPointerDown={e=>e.stopPropagation()} onDoubleClick={e=>e.stopPropagation()}
            onClick={()=>update({rows:rows.map((r,n)=>n===i?{...r,used:r.used.map((v,m)=>m===k?!v:v)}:r)})}>{used?'◆':'◇'}</button>)}</span>
        </div>;
      })}
    </div>)}</div>
  </div>;
}
