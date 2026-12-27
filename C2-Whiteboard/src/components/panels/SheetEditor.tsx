import {Plus, X} from 'lucide-react';
import type {Block, SheetBlockType} from '@/types';
import {getPath, setPath, SHEET_FIELDS, type SheetField} from '@/lib/sheetFields';
import {formatModifier} from '@/lib/utils';

type SheetBlock = Extract<Block, {type: SheetBlockType}>;

/** Edits every value of a sheet element, driven by its field list. */
export function SheetEditor({block, set}: {block: SheetBlock; set: (patch: Record<string, unknown>) => void}) {
  const content: unknown = block.content;
  const {fields, rows = []} = SHEET_FIELDS[block.type];
  const write = (path: string, value: unknown) => {
    const root = path.split('.')[0];
    const patch: Record<string, unknown> = {[root]: getPath(setPath(content, path, value), root)};
    if (block.type === 'abilityCard' && path === 'score') {
      patch.modifier = /^\d+$/.test(String(value).trim()) ? formatModifier(Number(value)) : '';
    }
    set(patch);
  };

  const field = ([key, label, kind]: SheetField, prefix = '', name = label) => {
    const path = prefix + key;
    const value = getPath(content, path);
    if (kind === 'check') {
      return (
        <label key={path} className="flex items-center justify-between gap-2">
          <span className="text-sm text-slate-600">{label}</span>
          <input
            type="checkbox"
            aria-label={name}
            checked={value === true}
            onChange={(e) => write(path, e.target.checked)}
            className="h-4 w-4 accent-[var(--color-accent)]"
          />
        </label>
      );
    }
    const shared = {
      'aria-label': name,
      value: String(value ?? ''),
      className: 'field-input',
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => write(path, e.target.value),
    };
    return (
      <label key={path} className="block">
        <span className="field-label">{label}</span>
        {kind === 'area' ? <textarea rows={3} {...shared} /> : <input {...shared} />}
      </label>
    );
  };

  return (
    <>
      {fields.map((spec) => field(spec))}
      {rows.map(({key, name, columns, blank}) => {
        const items = getPath(content, key) as Record<string, unknown>[];
        return (
          <div key={key}>
            <div className="mb-2 flex items-center justify-between">
              <span className="field-label mb-0">{name} rows</span>
              {blank && (
                <button type="button" className="panel-btn px-2 py-1 text-xs" onClick={() => set({[key]: [...items, {...blank}]})}>
                  <Plus size={13} /> Add {name.toLowerCase()}
                </button>
              )}
            </div>
            <div className="space-y-2">
              {items.map((item, i) => (
                <details key={i} className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2">
                  <summary className="cursor-pointer text-sm font-medium text-slate-700">
                    {String(item.name || item.label || item.level || `${name} ${i + 1}`)}
                  </summary>
                  <div className="mt-2 space-y-2">
                    {columns.map((spec) => field(spec, `${key}.${i}.`, `${name} ${i + 1} ${spec[1].toLowerCase()}`))}
                    {blank && (
                      <button
                        type="button"
                        className="panel-btn px-2 py-1 text-xs hover:bg-red-50 hover:text-red-600"
                        onClick={() => set({[key]: items.filter((_, at) => at !== i)})}
                      >
                        <X size={13} /> Remove
                      </button>
                    )}
                  </div>
                </details>
              ))}
            </div>
          </div>
        );
      })}
    </>
  );
}
