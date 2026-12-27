import {cn} from '@/lib/utils';
import {pdfText, type BlockViewProps} from './shared';

export function TextBlock({block, editing, update}: BlockViewProps<'text'>) {
  const {style, content} = block;
  const common: React.CSSProperties = {
    fontSize: style?.fontSize ?? 15,
    textAlign: style?.align ?? 'left',
    color: style?.color,
    lineHeight: 1.5,
  };
  const titleClass = 'sheet-title w-full bg-transparent outline-none';
  const titleStyle = {fontSize: '0.8em'};

  if (editing) {
    return (
      <div className="flex h-full w-full flex-col" style={{fontSize: common.fontSize}}>
      {content.title !== undefined && (
        <input
          aria-label="Text title"
          value={content.title}
          onChange={(e) => update({title: e.target.value})}
          onPointerDown={(e) => e.stopPropagation()}
          className={titleClass}
          style={titleStyle}
        />
      )}
      <textarea
        autoFocus
        value={content.text}
        onChange={(e) => update({text: e.target.value})}
        onPointerDown={(e) => e.stopPropagation()}
        className="min-h-0 w-full flex-1 resize-none bg-transparent font-serif outline-none"
        style={common}
      />
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col" style={{fontSize: common.fontSize}}>
    {content.title ? <div {...pdfText('title')} className={titleClass} style={titleStyle}>{content.title}</div> : null}
    <div {...pdfText('text', !content.text)} className={cn(content.columns === 2 && 'text-columns', 'min-h-0 w-full flex-1 overflow-hidden whitespace-pre-wrap font-serif text-slate-800')} style={common}>
      {content.text || <span data-pdf-skip className="text-slate-400">Double-click to edit text…</span>}
    </div>
    </div>
  );
}
