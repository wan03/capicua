import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Medallion } from './art.tsx';
import type { Text } from './i18n.ts';
import { TABLE_IDS, type TableId } from '../../server/src/protocol.ts';
import { FAMILY_MAX, Painting, tableFor, TABLES, type TableStyle } from './tables.tsx';

const KINDS = ['scenes', 'flags', 'maps'] as const;

function Small({ id }: { id: TableId }): JSX.Element {
  return <span class="small-table" style={{ borderColor: TABLES[id].rim }}>{id === 'clasica' ? <Medallion /> : <Painting id={id} w={300} h={300} small />}</span>;
}

export interface PickerProps {
  t: Text;
  /** The painting this table comes with, and what to call it. */
  house: TableId;
  houseName: string;
  style: TableStyle;
  /** Keeps the choice; for how long is up to the screen. */
  onStyle: (s: TableStyle) => void;
}

/** Shows the table in use and opens the whole collection. */
export function TablePicker(p: PickerProps): JSX.Element {
  const { t } = p;
  const [open, setOpen] = useState(false);
  const now = tableFor(p.style, p.house);
  return (
    <div class="table-choice">
      <button class="table-now" onClick={() => setOpen(true)}><Small id={now} /><span><b>{t.yourTable}</b>{t.tables[now]}<small>{t.changeTable}</small></span></button>
      {open && <TableSheet {...p} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** The whole collection, and the name to paint on it. */
export function TableSheet({ t, house, houseName, style, onStyle, onClose }: PickerProps & { onClose: () => void }): JSX.Element {
  const ref = useRef<HTMLDialogElement>(null);
  const set = (part: Partial<TableStyle>): void => onStyle({ ...style, ...part });
  useEffect(() => {
    ref.current!.showModal();
    ref.current!.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'center' });
  }, []);
  const card = (id: TableStyle['id'], look: TableId, name: string): JSX.Element => (
    <button key={id} class="table-card" data-table={id} aria-pressed={style.id === id} onClick={() => set({ id })}><Small id={look} /><span>{name}</span></button>
  );
  return (
    <dialog class="sheet tables" ref={ref} onClose={onClose} aria-label={t.yourTable} onClick={(e) => { if (e.target === ref.current) ref.current!.close(); }}>
      <div class="sheet-body">
        <h2 tabIndex={-1} autofocus>{t.pickTable}</h2>
        <label class="field"><span>{t.family}</span>
          <input name="family" value={style.family} maxLength={FAMILY_MAX} placeholder={t.familyHint} autocomplete="off" onInput={(e) => set({ family: e.currentTarget.value })} /></label>
        <div class="table-grid">{card('house', house, houseName)}</div>
        {KINDS.map((k) => (
          <section key={k}><h3>{t.tableKinds[k]}</h3><div class="table-grid">{TABLE_IDS.filter((id) => TABLES[id].kind === k).map((id) => card(id, id, t.tables[id]))}</div></section>
        ))}
        <div class="actions"><button class="main" onClick={() => ref.current!.close()}>{t.done}</button></div>
      </div>
    </dialog>
  );
}
