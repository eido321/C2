import type {ReactNode} from 'react';
import type {AttackRow, BlockBase, BlockContentMap, SheetBlockType} from '@/types';
import {getPath, setPath} from '@/lib/sheetFields';
import {cn, formatModifier} from '@/lib/utils';
import {pdfCheck, pdfText, type BlockViewProps} from './shared';

type Shape = 'diamond' | 'circle';
interface TextOptions {
  /** Several lines instead of one. */
  area?: boolean;
  className?: string;
}
interface Parts {
  /** A value: an input while editing, otherwise text the PDF turns into a field. */
  text: (path: string, label: string, options?: TextOptions) => ReactNode;
  /** A tick that also works without opening the editor. */
  mark: (path: string, label: string, shape?: Shape) => ReactNode;
  /** A value with its caption underneath, like a line on a paper form. */
  line: (path: string, label: string, options?: TextOptions) => ReactNode;
}
type ViewProps<T extends SheetBlockType> = Parts & {content: BlockContentMap[T]};

function makeParts({block, editing, update}: BlockViewProps<SheetBlockType>): Parts {
  const write = (path: string, value: unknown) => {
    const next = setPath(block.content, path, value) as unknown as Record<string, unknown>;
    const patch: Record<string, unknown> = {[path.split('.')[0]]: next[path.split('.')[0]]};
    if (block.type === 'abilityCard' && path === 'score') {
      patch.modifier = /^\d+$/.test(String(value).trim()) ? formatModifier(Number(value)) : '';
    }
    update(patch);
  };
  const text: Parts['text'] = (path, label, {area, className} = {}) => {
    const value = String(getPath(block.content, path) ?? '');
    const classes = cn('sheet-value', area && 'sheet-area', className);
    if (!editing || block.locked) return <div {...pdfText(path, !value)} className={classes}>{value}</div>;
    const shared = {
      'aria-label': label,
      value,
      className: classes,
      onPointerDown: (e: React.PointerEvent) => e.stopPropagation(),
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => write(path, e.target.value),
    };
    return area ? <textarea {...shared} /> : <input {...shared} />;
  };
  const mark: Parts['mark'] = (path, label, shape = 'diamond') => {
    const on = getPath(block.content, path) === true;
    return (
      <button
        type="button"
        {...pdfCheck(path, on, shape)}
        aria-label={label}
        aria-pressed={on}
        title={label}
        disabled={block.locked}
        className="sheet-mark"
        onPointerDown={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        onClick={() => write(path, !on)}
      >
        <svg viewBox="0 0 10 10" aria-hidden="true" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth=".6">
          {shape === 'circle' ? <circle cx="5" cy="5" r="3" /> : <path d="M5 2 8 5 5 8 2 5Z" />}
        </svg>
      </button>
    );
  };
  const line: Parts['line'] = (path, label, options) => (
    <div className="sheet-line">
      {text(path, label, options)}
      <small>{label}</small>
    </div>
  );
  return {text, mark, line};
}

function Title({children}: {children: ReactNode}) {
  return <h3 className="sheet-title">{children}</h3>;
}

function CharacterHeader({content, line}: ViewProps<'characterHeader'>) {
  return (
    <div className="sheet-header">
      <div className="sheet-lines two">
        <div className="wide sheet-name">{line('name', 'Character name')}</div>
        {line('background', 'Background')}
        {line('className', 'Class')}
        {line('species', 'Species')}
        {line('subclass', 'Subclass')}
      </div>
      <div className="sheet-level">
        {line('level', 'Level', {className: 'sheet-big'})}
        {line('xp', 'XP')}
      </div>
      {content.showLooks && (
        <div className="sheet-lines three">
          {line('age', 'Age')}
          {line('height', 'Height')}
          {line('weight', 'Weight')}
          {line('eyes', 'Eyes')}
          {line('hair', 'Hair')}
          {line('skin', 'Skin')}
          <div className="wide">{line('features', 'Distinguishing features')}</div>
        </div>
      )}
    </div>
  );
}

function AbilityCard({content, text, mark}: ViewProps<'abilityCard'>) {
  return (
    <div className="sheet-col">
      {text('label', 'Ability', {className: 'sheet-title'})}
      <div className="sheet-ability">
        <div>
          {text('modifier', 'Modifier', {className: 'sheet-modifier'})}
          <small>Modifier</small>
        </div>
        <div>
          {text('score', 'Score', {className: 'sheet-score'})}
          <small>Score</small>
        </div>
      </div>
      {content.showSave && (
        <div className="sheet-skill sheet-save">
          <span className="sheet-marks">{mark('save.proficient', `${content.label} saving throw proficiency`, 'circle')}</span>
          {text('save.bonus', 'Saving throw bonus', {className: 'sheet-bonus'})}
          <strong>Saving Throw</strong>
        </div>
      )}
      {content.skills.length > 0 && (
        <div className="sheet-skills">
          {content.skills.map((skill, i) => (
            <div className="sheet-skill" key={i}>
              <span className="sheet-marks">
                {mark(`skills.${i}.proficient`, `${skill.name} proficiency`, 'circle')}
                {mark(`skills.${i}.expertise`, `${skill.name} expertise`, 'circle')}
              </span>
              {text(`skills.${i}.bonus`, `${skill.name} bonus`, {className: 'sheet-bonus'})}
              {text(`skills.${i}.name`, 'Skill name')}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SkillList({content, text, mark}: ViewProps<'skillList'>) {
  return (
    <div className="sheet-col">
      {text('title', 'Title', {className: 'sheet-title'})}
      <div data-canvas-wheel="internal-scroll" className="sheet-skills sheet-scroll">
        {content.rows.map((row, i) => (
          <div className="sheet-skill" data-pdf-row="item" key={i}>
            <span className="sheet-marks">
              {mark(`rows.${i}.proficient`, `${row.name} proficiency`, 'circle')}
              {content.showExpertise && mark(`rows.${i}.expertise`, `${row.name} expertise`, 'circle')}
            </span>
            {text(`rows.${i}.bonus`, `${row.name} bonus`, {className: 'sheet-bonus'})}
            <span className="sheet-skill-name">
              {row.name}
              {row.ability && <em> ({row.ability})</em>}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function TickStat({content, text, mark}: ViewProps<'tickStat'>) {
  return (
    <div className="sheet-col sheet-tick-stat">
      {text('label', 'Label', {className: 'sheet-title'})}
      {content.showValue ? (
        <>
          {text('value', 'Value', {className: 'sheet-big'})}
          <div className="sheet-tick">
            {mark('ticked', content.tickLabel || content.label)}
            <span>{content.tickLabel}</span>
          </div>
        </>
      ) : (
        <>
          <div className="sheet-tick-only">{mark('ticked', content.label)}</div>
          {content.tickLabel && <small>{content.tickLabel}</small>}
        </>
      )}
    </div>
  );
}

function HitPoints({text, line}: Parts) {
  return (
    <div className="sheet-hp">
      <section>
        <Title>Hit Points</Title>
        <div className="sheet-hp-row">
          <div className="sheet-line sheet-current">
            {text('current', 'Current hit points', {className: 'sheet-big'})}
            <small>Current</small>
          </div>
          <div className="sheet-col">
            {line('temp', 'Temp')}
            {line('max', 'Max')}
          </div>
        </div>
      </section>
      <section>
        <Title>Hit Dice</Title>
        <div className="sheet-col">
          {line('diceSpent', 'Spent')}
          {line('diceMax', 'Max')}
        </div>
      </section>
    </div>
  );
}

function DeathSaves({content, mark}: ViewProps<'deathSaves'>) {
  return (
    <div className="sheet-col">
      <Title>Death Saves</Title>
      <div className="sheet-death">
        {(['successes', 'failures'] as const).map((key) => (
          <div key={key}>
            <small>{key === 'successes' ? 'Successes' : 'Failures'}</small>
            <span className="sheet-marks">
              {content[key].map((_, i) => (
                <span className="contents" key={i}>{mark(`${key}.${i}`, `Death save ${key === 'successes' ? 'success' : 'failure'} ${i + 1}`)}</span>
              ))}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Conditions({content, text, mark}: ViewProps<'conditions'>) {
  return (
    <div className="sheet-conditions">
      <section className="sheet-col">
        <Title>Conditions</Title>
        <div className="sheet-condition-grid">
          {content.conditions.map((condition, i) => (
            <div className="sheet-tick" key={i}>
              {mark(`conditions.${i}.active`, condition.name, 'circle')}
              <span>{condition.name}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="sheet-col">
        <Title>Exhaustion</Title>
        {text('exhaustion', 'Exhaustion level', {className: 'sheet-big'})}
        <small className="text-center">Level</small>
      </section>
    </div>
  );
}

function AttackTable({rows, path, text}: {rows: AttackRow[]; path: string; text: Parts['text']}) {
  return (
    <div className="sheet-attacks">
      <div className="sheet-attack sheet-attack-head">
        <small>Name</small>
        <small>Atk Bonus / DC</small>
        <small>Damage &amp; Type</small>
        <small>Notes</small>
      </div>
      <div data-canvas-wheel="internal-scroll" className="sheet-attack-rows sheet-scroll">
        {rows.map((row, i) => (
          <div className="sheet-attack" data-pdf-row="item" key={i}>
            {text(`${path}.${i}.name`, `Attack ${i + 1} name`)}
            {text(`${path}.${i}.bonus`, `${row.name || `Attack ${i + 1}`} bonus`)}
            {text(`${path}.${i}.damage`, `${row.name || `Attack ${i + 1}`} damage`)}
            <div className="sheet-attack-notes">
              <small>Notes</small>
              {text(`${path}.${i}.notes`, `${row.name || `Attack ${i + 1}`} notes`)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Attacks({content, text}: ViewProps<'attacks'>) {
  return (
    <div className="sheet-col">
      {text('title', 'Title', {className: 'sheet-title'})}
      <AttackTable rows={content.rows} path="rows" text={text} />
    </div>
  );
}

function Resource({content, text}: ViewProps<'resource'>) {
  return (
    <div className="sheet-col">
      {text('title', 'Title', {className: 'sheet-title'})}
      <div className="sheet-resource">
        {content.rows.map((row, i) => (
          <div key={i}>
            {text(`rows.${i}.label`, 'Label', {className: 'sheet-resource-label'})}
            {text(`rows.${i}.value`, row.label || 'Value', {className: 'sheet-box'})}
          </div>
        ))}
      </div>
    </div>
  );
}

function Coins({content, text}: ViewProps<'coins'>) {
  return (
    <div className="sheet-col">
      <Title>Coins</Title>
      <div className="sheet-coins">
        {(['cp', 'sp', 'ep', 'gp', 'pp'] as const).map((coin) => (
          <div key={coin}>
            <small>{coin.toUpperCase()}</small>
            {text(coin, coin.toUpperCase(), {className: 'sheet-box'})}
          </div>
        ))}
      </div>
      {content.showOther && (
        <>
          <small className="mt-2">Other wealth</small>
          {text('other', 'Other wealth', {area: true})}
        </>
      )}
    </div>
  );
}

function SubclassSpells({content, text}: ViewProps<'subclassSpells'>) {
  return (
    <div className="sheet-col">
      {text('title', 'Title', {className: 'sheet-title'})}
      <div className="sheet-level-row">
        <small>{content.levelLabel}</small>
        <small>Spells</small>
      </div>
      <div data-canvas-wheel="internal-scroll" className="sheet-level-rows sheet-scroll">
        {content.rows.map((row, i) => (
          <div className="sheet-level-row" data-pdf-row="item" key={i}>
            {text(`rows.${i}.level`, 'Level', {className: 'sheet-strong'})}
            {text(`rows.${i}.spells`, `${row.level} level spells`, {className: 'sheet-ruled'})}
          </div>
        ))}
      </div>
    </div>
  );
}

function Training({content, text, mark}: ViewProps<'training'>) {
  const ticks = (label: string, items: [string, string][]) => (
    <div className="sheet-training">
      <small>{label}</small>
      {items.map(([path, name]) => (
        <div className="sheet-tick" key={path}>
          {mark(path, `${name} training`)}
          <span>{name}</span>
        </div>
      ))}
    </div>
  );
  return (
    <div className="sheet-col">
      <Title>Equipment Training &amp; Proficiencies</Title>
      {ticks('Armor', [['light', 'Light'], ['medium', 'Medium'], ['heavy', 'Heavy'], ['shields', 'Shields']])}
      {content.showWeaponTicks && ticks('Weapons', [['simple', 'Simple'], ['martial', 'Martial'], ['improvised', 'Improvised']])}
      <small className="sheet-rule">{content.showWeaponTicks ? 'Other weapons' : 'Weapons'}</small>
      {text('weapons', 'Weapons', {area: true})}
      <small className="sheet-rule">Tools</small>
      {text('tools', 'Tools', {area: true})}
    </div>
  );
}

function Companion({content, text, mark, line}: ViewProps<'companion'>) {
  return (
    <div className="sheet-col sheet-companion">
      <div className="sheet-lines companion-name">
        {line('name', 'Companion name')}
        {line('size', 'Size')}
        {line('type', 'Type')}
      </div>
      <div className="companion-top">
        <div className="sheet-panel"><HitPoints text={text} mark={mark} line={line} /></div>
        {([['ac', 'AC'], ['initiative', 'Initiative'], ['speed', 'Speed']] as const).map(([path, label]) => (
          <div className="sheet-panel sheet-col" key={path}>
            <Title>{label}</Title>
            {text(path, label, {className: 'sheet-big'})}
          </div>
        ))}
      </div>
      <div className="companion-middle">
        {[0, 3].map((start) => (
          <div className="companion-abilities" key={start}>
            <span />
            <small>Score</small>
            <small>Mod</small>
            <small>Save</small>
            {content.abilities.slice(start, start + 3).map((ability, i) => (
              <div className="contents" key={ability.label}>
                <strong>{ability.label}</strong>
                {(['score', 'modifier', 'save'] as const).map((key) => (
                  <div key={key}>{text(`abilities.${start + i}.${key}`, `${ability.label} ${key}`, {className: 'sheet-box'})}</div>
                ))}
              </div>
            ))}
          </div>
        ))}
        <div className="sheet-panel sheet-col">
          <Title>Senses</Title>
          {text('senses', 'Senses', {area: true})}
        </div>
      </div>
      <div className="sheet-panel sheet-col companion-traits">
        <Title>Traits</Title>
        {text('traits', 'Traits', {area: true})}
      </div>
      <div className="sheet-panel sheet-col companion-attacks">
        <Title>Attacks</Title>
        <AttackTable rows={content.attacks} path="attacks" text={text} />
      </div>
    </div>
  );
}

function render(block: BlockBase<SheetBlockType>, parts: Parts): ReactNode {
  const view = <T extends SheetBlockType>(View: (props: ViewProps<T>) => ReactNode) => (
    <View {...parts} content={block.content as BlockContentMap[T]} />
  );
  switch (block.type) {
    case 'characterHeader': return view<'characterHeader'>(CharacterHeader);
    case 'abilityCard': return view<'abilityCard'>(AbilityCard);
    case 'skillList': return view<'skillList'>(SkillList);
    case 'tickStat': return view<'tickStat'>(TickStat);
    case 'hitPoints': return view<'hitPoints'>(HitPoints);
    case 'deathSaves': return view<'deathSaves'>(DeathSaves);
    case 'conditions': return view<'conditions'>(Conditions);
    case 'attacks': return view<'attacks'>(Attacks);
    case 'resource': return view<'resource'>(Resource);
    case 'coins': return view<'coins'>(Coins);
    case 'subclassSpells': return view<'subclassSpells'>(SubclassSpells);
    case 'training': return view<'training'>(Training);
    case 'companion': return view<'companion'>(Companion);
  }
}

/** Elements modelled on the boxes of a printed character sheet. */
export function SheetBlock(props: BlockViewProps<SheetBlockType>) {
  return <div className="sheet-card">{render(props.block, makeParts(props))}</div>;
}
