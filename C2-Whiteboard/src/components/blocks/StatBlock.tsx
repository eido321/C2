import {pdfText, type BlockViewProps} from './shared';

export function StatBlock({block, editing, update}: BlockViewProps<'statBlock'>) {
  const {content} = block;

  if (editing) {
    return (
      <div
        className="flex h-full w-full flex-col items-center justify-center gap-1"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <input
          value={content.label}
          onChange={(e) => update({label: e.target.value})}
          className="w-full bg-transparent text-center font-display text-[calc(var(--block-font,15px)*0.8)] font-bold uppercase tracking-wide text-accent outline-none"
        />
        <input
          value={content.value}
          onChange={(e) => update({value: e.target.value})}
          className="w-full bg-transparent text-center font-serif text-[calc(var(--block-font,15px)*2.4)] font-bold text-slate-800 outline-none"
        />
        <input
          value={content.hint ?? ''}
          onChange={(e) => update({hint: e.target.value})}
          placeholder="hint"
          className="w-full bg-transparent text-center text-[calc(var(--block-font,15px)*0.733)] italic text-slate-400 outline-none"
        />
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-0.5">
      <div {...pdfText('label')} className="font-display text-[calc(var(--block-font,15px)*0.8)] font-bold uppercase tracking-wide text-accent">{content.label}</div>
      <div {...pdfText('value', !content.value)} className="w-full text-center font-serif text-[calc(var(--block-font,15px)*2.4)] font-bold leading-none text-slate-800">{content.value || '—'}</div>
      {content.hint ? <div {...pdfText('hint')} className="w-full text-center text-[calc(var(--block-font,15px)*0.733)] italic text-slate-400">{content.hint}</div> : null}
    </div>
  );
}

