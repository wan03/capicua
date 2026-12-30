import type { GameId } from '@capicua/engine';
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Medallion } from './art.tsx';
import type { Text } from './i18n.ts';
import { FAMILY_MAX, Painting, saveStyle, TABLE_IDS, tableFor, TABLES, type TableId, type TableStyle } from './tables.tsx';

const KINDS = ['scenes', 'flags', 'maps'] as const;

function Small({ id }: { id: TableId }): JSX.Element {
  return <span class="small-table" style={{ borderColor: TABLES[id].rim }}>{id === 'clasica' ? <Medallion /> : <Painting id={id} w={300} h={300} small />}</span>;
}

/** Shows the table in use and opens the whole collection. */
export function TablePicker({ t, game, style, onStyle }: { t: Text; game: GameId; style: TableStyle; onStyle: (s: TableStyle) => void }): JSX.Element {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const set = (part: Partial<TableStyle>): void => {
    const next = { ...style, ...part };
    saveStyle(next);
    onStyle(next);
  };
  useEffect(() => {
    if (!open) return;
    ref.current!.showModal();
    ref.current!.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'center' });
  }, [open]);
  const now = tableFor(style, game);
  const card = (id: TableStyle['id'], look: TableId, name: string): JSX.Element => (
    <button key={id} class="table-card" data-table={id} aria-pressed={style.id === id} onClick={() => set({ id })}><Small id={look} /><span>{name}</span></button>
  );
  return (
    <div class="table-choice">
      <button class="table-now" onClick={() => setOpen(true)}><Small id={now} /><span><b>{t.yourTable}</b>{t.tables[now]}<small>{t.changeTable}</small></span></button>
      {open && (
        <dialog class="sheet tables" ref={ref} onClose={() => setOpen(false)} aria-label={t.yourTable} onClick={(e) => { if (e.target === ref.current) ref.current!.close(); }}>
          <div class="sheet-body">
            <h2 tabIndex={-1} autofocus>{t.pickTable}</h2>
            <label class="field"><span>{t.family}</span>
              <input name="family" value={style.family} maxLength={FAMILY_MAX} placeholder={t.familyHint} autocomplete="off" onInput={(e) => set({ family: e.currentTarget.value })} /></label>
            <div class="table-grid">{card('house', tableFor({ ...style, id: 'house' }, game), t.houseTable)}</div>
            {KINDS.map((k) => (
              <section key={k}><h3>{t.tableKinds[k]}</h3><div class="table-grid">{TABLE_IDS.filter((id) => TABLES[id].kind === k).map((id) => card(id, id, t.tables[id]))}</div></section>
            ))}
            <div class="actions"><button class="main" onClick={() => ref.current!.close()}>{t.done}</button></div>
          </div>
        </dialog>
      )}
    </div>
  );
}
