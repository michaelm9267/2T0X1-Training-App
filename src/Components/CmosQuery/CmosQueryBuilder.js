import { useEffect, useMemo, useRef, useState } from 'react';
import { BUCKETS, FLAGS, MEASURES, PRESETS, QUICK_BY, TYPE, addTable, blankAgg, keyLabel, sizeCols, allCols, applyPreset, buildSql, createDictionary, datePreset, dateCols, desc, flagAvail, isDate, ref, removeTable, restore, searchTables, setBase, setFlag, tokenize } from './queryLogic';
import './cmosQuery.css';

const STORE = 'transitiq.cmosQuery';
const DP = [['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['m', 'This month'], ['lm', 'Last month'], ['fy', 'This fiscal year'], ['lfy', 'Last fiscal year'], ['none', 'No date limit']];
const OPS = [['=', 'equals'], ['<>', 'does not equal'], ['in', 'is one of'], ['nin', 'is not one of'], ['like', 'contains'], ['sw', 'starts with'], ['>', 'greater than'], ['<', 'less than'], ['>=', 'at least'], ['<=', 'at most'], ['null', 'is empty'], ['nn', 'is not empty']];
const GROUPS = [...new Set(PRESETS.map(p => p.g))];

// The 240 KB table dictionary loads as its own chunk the first time the tool opens.
let dictionary;
const loadDictionary = () => dictionary || (dictionary = import('./schema.json').then(m => createDictionary(m.default || m)).catch(e => { dictionary = null; throw e; }));

function ColOptions({ list, blankLabel }) {
  return <>{blankLabel !== undefined && <option value="">{blankLabel}</option>}{list.map(v => <option key={v} value={v}>{v}</option>)}</>;
}

function TableSearch({ id, label, placeholder, D, S, joinMode, shown, onPick }) {
  const [text, setText] = useState(shown || '');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  useEffect(() => { if (!open) setText(shown || ''); }, [shown, open]);
  const query = !joinMode && text === shown ? '' : text;
  const results = useMemo(() => open ? searchTables(D, S, query, joinMode) : [], [D, S, query, joinMode, open]);
  const pick = o => { if (!o) return; setOpen(false); setActive(-1); setText(joinMode ? '' : o.n); onPick(o); };
  function onKeyDown(e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setOpen(true); setActive(k => e.key === 'ArrowDown' ? Math.min(k + 1, results.length - 1) : Math.max(k - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(results[active < 0 ? 0 : active]); }
    else if (e.key === 'Escape') setOpen(false);
  }
  return (
    <div className="cq-combo">
      <label className="cq-field" htmlFor={id}><span>{label}</span>
        <input id={id} className="cq-mono" autoComplete="off" placeholder={placeholder} value={text} role="combobox" aria-expanded={open} aria-controls={`${id}-list`}
          onFocus={e => { if (!joinMode) e.target.select(); setOpen(true); }} onChange={e => { setText(e.target.value); setOpen(true); setActive(-1); }}
          onKeyDown={onKeyDown} onBlur={() => setTimeout(() => setOpen(false), 120)} />
      </label>
      {open && <div className="cq-results" id={`${id}-list`} role="listbox" onMouseDown={e => e.preventDefault()}>
        {results.length ? results.map((o, i) => <button type="button" role="option" aria-selected={i === active} key={`${o.n}-${o.v || ''}-${i}`} className={i === active ? 'cq-on' : ''} onClick={() => pick(o)}>
          <span className="cq-n">{o.n}</span><span className="cq-d">{desc(o.n)}</span><span className="cq-c">{D.T[o.n].cols.length} cols</span>{o.v && <span className="cq-v">{o.v}</span>}
        </button>) : <p className="cq-empty">No tables match.</p>}
      </div>}
    </div>
  );
}

function TableCard({ D, S, t, i, update }) {
  const [colFilter, setColFilter] = useState('');
  const cs = D.T[t.name].cols;
  const edit = fn => update(s => { const n = { ...s, tables: s.tables.map(x => x.alias === t.alias ? fn({ ...x, join: x.join && { ...x.join, on: x.join.on.map(o => ({ ...o })) } }) : x) }; return n; });
  const fromCols = i ? D.T[S.tables.find(x => x.alias === t.join.from).name].cols.map(c => t.join.from + '.' + c[0]) : [];
  const ownCols = cs.map(c => t.alias + '.' + c[0]);
  const shownCols = cs.filter(c => c[0].includes(colFilter.toUpperCase()));
  return (
    <div className="cq-tcard">
      <div className="cq-thead">
        <span className="cq-alias">{t.alias}</span><span className="cq-tname">{t.name}</span>
        <span className="cq-tdesc">{desc(t.name)}{i ? ` · joined to ${t.join.from} on ${t.join.via}` : ''}</span>
        {i > 0 && <>
          <select aria-label="Join type" value={t.join.type} onChange={e => edit(x => { x.join.type = e.target.value; return x; })}>
            <option value="LEFT">Keep all {t.join.from} rows</option><option value="INNER">Only matching rows</option>
          </select>
          <button type="button" className="cq-x" aria-label={`Remove ${t.name}`} onClick={() => update(s => removeTable(D, s, t.alias))}>×</button>
        </>}
      </div>
      {i > 0 && <div className="cq-on">
        {t.join.on.map((o, k) => <div className="cq-onrow" key={k}>
          <select className="cq-mono" aria-label="Join column" value={o.l} onChange={e => edit(x => { x.join.on[k].l = e.target.value; return x; })}><ColOptions list={fromCols} blankLabel="" /></select>
          <span className="cq-eq">=</span>
          <select className="cq-mono" aria-label="Join column" value={o.r} onChange={e => edit(x => { x.join.on[k].r = e.target.value; return x; })}><ColOptions list={ownCols} blankLabel="" /></select>
          <button type="button" className="cq-x" aria-label="Remove condition" onClick={() => edit(x => { x.join.on.splice(k, 1); return x; })}>×</button>
        </div>)}
        <div><button type="button" className="cq-sm" onClick={() => edit(x => { x.join.on.push({ l: '', r: '' }); return x; })}>Add join condition</button></div>
      </div>}
      <details className="cq-cols" open={t.open} onToggle={e => { const open = e.currentTarget.open; if (open !== t.open) edit(x => ({ ...x, open })); }}>
        <summary>Columns · {t.cols.length} of {cs.length} selected</summary>
        <div className="cq-ctools">
          <input placeholder="Filter columns" aria-label="Filter columns" value={colFilter} onChange={e => setColFilter(e.target.value)} />
          <button type="button" className="cq-sm" onClick={() => edit(x => ({ ...x, cols: cs.map(c => c[0]) }))}>All</button>
          <button type="button" className="cq-sm" onClick={() => edit(x => ({ ...x, cols: cs.filter(c => c[1] === 1).map(c => c[0]) }))}>Keys</button>
          <button type="button" className="cq-sm" onClick={() => edit(x => ({ ...x, cols: [] }))}>None</button>
        </div>
        <div className="cq-cgrid">
          {shownCols.map(c => <label key={c[0]}>
            <input type="checkbox" checked={t.cols.includes(c[0])} onChange={e => { const on = e.target.checked; edit(x => ({ ...x, cols: on ? [...x.cols, c[0]] : x.cols.filter(n => n !== c[0]) })); }} />
            <span className="cq-cn">{c[0]}{c[1] === 1 && <> <span className="cq-pk">PK</span></>}{c[2] && <> <span className="cq-ty">→ {c[2]}</span></>}</span>
            <span className="cq-ty">{TYPE[c[4]] || c[4]} {c[3]}</span>
          </label>)}
        </div>
      </details>
    </div>
  );
}

function SummaryPanel({ D, S, set }) {
  const A = S.agg, ac = allCols(D, S);
  const numCols = ac.filter(c => ref(D, S, c)?.[4] === 'N');
  const setAgg = patch => set({ agg: { ...A, ...patch }, preset: '' });
  const editBy = (k, patch) => setAgg({ by: A.by.map((b, i) => i === k ? { ...b, ...patch } : b) });
  const editM = (k, patch) => setAgg({ m: A.m.map((m, i) => i === k ? { ...m, ...patch } : m) });
  const same = (a, b) => a.length === b.length && a.every((x, i) => x.col === b[i].col && (x.b || '') === (b[i].b || ''));
  const sizes = sizeCols(D, S);
  return <div className="cq-summary">
    <div className="cq-field"><span>Break out by</span><div className="cq-chips">
      {QUICK_BY.map(Q => { const by = Q.by(D, S); return <button type="button" key={Q.k} className="cq-sm" disabled={!by} aria-pressed={!!by && same(by, A.by)} title={by ? undefined : 'Not in these tables'}
        onClick={() => setAgg({ by, sort: Q.k === 'total' ? A.sort : ['day', 'week', 'month', 'fq', 'fy'].includes(Q.k) || Q.k === 'tp' ? 'group' : 'measure' })}>{Q.n}</button>; })}
    </div></div>
    {A.by.map((b, k) => { const isD = isDate(ref(D, S, b.col)); return <div className="cq-mrow" key={k}>
      <select className="cq-mono" aria-label="Break out by column" value={b.col} onChange={e => editBy(k, { col: e.target.value, b: isDate(ref(D, S, e.target.value)) ? (b.b || 'month') : '' })}><ColOptions list={ac} /></select>
      {isD ? <select aria-label="Date grouping" value={b.b} onChange={e => editBy(k, { b: e.target.value })}><option value="">Exact date and time</option>{Object.entries(BUCKETS).map(([v, B]) => <option key={v} value={v}>{B.n}</option>)}</select> : <span />}
      <button type="button" className="cq-x" aria-label="Remove breakout" onClick={() => setAgg({ by: A.by.filter((_, i) => i !== k) })}>×</button>
    </div>; })}
    <div className="cq-row"><button type="button" className="cq-sm" onClick={() => { const c = ac.find(x => x.endsWith('.MODE_CODE')) || ac[0]; setAgg({ by: [...A.by, { col: c, b: isDate(ref(D, S, c)) ? 'month' : '' }] }); }}>Add a breakout</button></div>

    <div className="cq-field"><span>Measures</span></div>
    {A.m.map((m, k) => { const M = MEASURES[m.fn]; return <div className="cq-mrow" key={k}>
      <select aria-label="Measure" value={m.fn} onChange={e => { const fn = e.target.value, N = MEASURES[fn]; const list = N.num ? numCols : ac; editM(k, { fn, col: N.col ? (list.includes(m.col) ? m.col : list[0] || '') : '' }); }}>
        {Object.entries(MEASURES).map(([v, N]) => <option key={v} value={v}>{v === 'key' ? keyLabel(D, S) : N.n}</option>)}
      </select>
      {M.col ? <select className="cq-mono" aria-label="Measure column" value={m.col} onChange={e => editM(k, { col: e.target.value })}><ColOptions list={M.num ? numCols : ac} /></select> : <span />}
      <button type="button" className="cq-x" aria-label="Remove measure" onClick={() => setAgg({ m: A.m.filter((_, i) => i !== k) })}>×</button>
    </div>; })}
    <div className="cq-row">
      <button type="button" className="cq-sm" onClick={() => setAgg({ m: [...A.m, { fn: 'sum', col: numCols[0] || '' }] })}>Add a measure</button>
      <button type="button" className="cq-sm" disabled={!sizes.length} onClick={() => setAgg({ m: [...A.m.filter(m => !(m.fn === 'sum' && sizes.includes(m.col))), ...sizes.map(col => ({ fn: 'sum', col }))] })}>Add pieces, weight and cube totals</button>
    </div>
    <div className="cq-opts">
      <label className="cq-chk"><input type="checkbox" checked={A.pct} onChange={e => setAgg({ pct: e.target.checked })} />Show percent of total</label>
      <label className="cq-chk"><input type="checkbox" checked={A.total} onChange={e => setAgg({ total: e.target.checked })} />Add subtotals and a grand total</label>
      <label className="cq-field" htmlFor="cq-asort"><span>Sort</span><select id="cq-asort" value={A.sort} onChange={e => setAgg({ sort: e.target.value })}><option value="measure">Largest first (by the first measure)</option><option value="group">In order of the breakout (dates oldest first)</option></select></label>
    </div>
  </div>;
}

function Builder({ D }) {
  const [S, setS] = useState(() => { let saved = null; try { saved = JSON.parse(localStorage.getItem(STORE)); } catch (e) { /* ignore */ } return restore(D, saved) || applyPreset(D, PRESETS[0]); });
  const [copied, setCopied] = useState('');
  const sqlRef = useRef(null);
  const update = fn => setS(s => fn(s));
  const set = patch => setS(s => ({ ...s, ...patch }));
  useEffect(() => { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) { /* storage full or blocked */ } }, [S]);
  const { sql, W } = useMemo(() => buildSql(D, S), [D, S]);
  const dcs = dateCols(D, S), ac = allCols(D, S);
  const setFilter = (k, patch) => update(s => ({ ...s, filters: s.filters.map((f, i) => i === k ? { ...f, ...patch } : f) }));
  const moveFilter = k => update(s => { const fs = s.filters.slice(); const [f] = fs.splice(k, 1); fs.splice(k - 1, 0, f); fs[0] = { ...fs[0], conn: 'AND' }; return { ...s, filters: fs }; });
  const dropFilter = k => update(s => { const fs = s.filters.filter((_, i) => i !== k); if (fs[0]) fs[0] = { ...fs[0], conn: 'AND' }; return { ...s, filters: fs }; });
  const addFilter = () => update(s => { const all = allCols(D, s); return { ...s, filters: [...s.filters, { col: all.find(c => c.endsWith('.MODE_CODE')) || all[0], op: '=', val: '', conn: 'AND' }] }; });

  async function copy() {
    let ok = false;
    try { await navigator.clipboard.writeText(sql); ok = true; } catch (e) {
      const ta = document.createElement('textarea'); ta.value = sql; document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch (_) { /* unsupported */ } ta.remove();
    }
    if (!ok && sqlRef.current) { const r = document.createRange(); r.selectNodeContents(sqlRef.current); const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); }
    setCopied(ok ? 'Copied' : 'Selected, press Ctrl+C'); setTimeout(() => setCopied(''), 1800);
  }

  let gi = 0;
  const filterRows = S.filters.map((f, k) => {
    const or = k > 0 && f.conn === 'OR'; if (k > 0 && !or) gi++;
    const nextOr = S.filters[k + 1] && S.filters[k + 1].conn === 'OR';
    const grp = or || nextOr ? ` cq-grp cq-g${gi % 2}` : '';
    const noVal = ['null', 'nn'].includes(f.op);
    return <div key={k} className="cq-fblock">
      {k > 0 && <div className={`cq-conn${or ? grp : ''}`}><select aria-label="How this filter combines with the one above" value={or ? 'OR' : 'AND'} onChange={e => { setFilter(k, { conn: e.target.value }); set({ preset: '' }); }}><option value="AND">and</option><option value="OR">or</option></select></div>}
      <div className={`cq-frow${grp}`}>
        <select className="cq-mono" aria-label="Filter column" value={f.col} onChange={e => setFilter(k, { col: e.target.value })}><ColOptions list={ac} /></select>
        <select aria-label="Operator" value={f.op} onChange={e => setFilter(k, { op: e.target.value })}>{OPS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <input className="cq-mono" aria-label="Value" value={f.val} disabled={noVal} placeholder={isDate(ref(D, S, f.col)) ? 'YYYY-MM-DD' : 'Value'} onChange={e => setFilter(k, { val: e.target.value })} />
        {k ? <button type="button" className="cq-x" aria-label="Move filter up" title="Move up" onClick={() => moveFilter(k)}>↑</button> : <span />}
        <button type="button" className="cq-x" aria-label="Remove filter" onClick={() => dropFilter(k)}>×</button>
      </div>
    </div>;
  });

  return <>
    <nav className="cq-presets" aria-label="Ready queries">
      {GROUPS.map(g => <div className="cq-pg" key={g}><h4>{g}</h4><div className="cq-chips">
        {PRESETS.map((p, i) => p.g !== g ? null : <button type="button" key={p.n} className="cq-sm" aria-pressed={S.preset === p.n} onClick={() => setS(applyPreset(D, PRESETS[i]))}>{p.n}</button>)}
      </div></div>)}
    </nav>
    <div className="cq-wrap">
      <section className="cq-steps">
        <div className="cq-card">
          <h3><b>1</b>Tables</h3>
          <p className="cq-hint">Choose the main table, then add related tables. Tables CMOS links by key are suggested first, with the join already filled in.</p>
          <div className="cq-row">
            <div className="cq-grow"><TableSearch id="cq-main" label="Main table" placeholder="Search tables or column names, e.g. SHP_ITEM or TCN" D={D} S={S} shown={S.tables[0]?.name} onPick={o => setS(s => setBase(D, s, o.n))} /></div>
            <label className="cq-field cq-dodaac" htmlFor="cq-dodaac"><span>Your DODAAC (optional)</span><input id="cq-dodaac" className="cq-mono" maxLength={6} placeholder="ACCESS_DODAAC" value={S.dodaac} onChange={e => set({ dodaac: e.target.value })} /></label>
          </div>
          {S.tables.map((t, i) => <TableCard key={t.alias + t.name} D={D} S={S} t={t} i={i} update={update} />)}
          <div className="cq-addtable"><TableSearch id="cq-join" label="Add a related table" placeholder="Search, or click to see linked tables" D={D} S={S} joinMode onPick={o => setS(s => addTable(D, s, o.n, o.rel || null, o.from, o.dir))} /></div>
        </div>
        <div className="cq-card">
          <h3><b>2</b>Date range</h3>
          <p className="cq-hint">Limits rows on one date column. The end date is included in full.</p>
          <div className="cq-row">
            <label className="cq-field cq-grow" htmlFor="cq-dcol"><span>Date column</span>
              <select id="cq-dcol" className="cq-mono" value={S.date.col} onChange={e => set({ date: { ...S.date, col: e.target.value } })}>{dcs.length ? <ColOptions list={dcs} /> : <option value="">No date columns in these tables</option>}</select>
            </label>
            <label className="cq-field" htmlFor="cq-dfrom"><span>From</span><input type="date" id="cq-dfrom" value={S.date.from} onChange={e => set({ date: { ...S.date, from: e.target.value, p: 'c' } })} /></label>
            <label className="cq-field" htmlFor="cq-dto"><span>To</span><input type="date" id="cq-dto" value={S.date.to} onChange={e => set({ date: { ...S.date, to: e.target.value, p: 'c' } })} /></label>
          </div>
          <div className="cq-chips">{DP.map(([k, l]) => <button type="button" key={k} className="cq-sm" aria-pressed={S.date.p === k} onClick={() => setS(s => datePreset(s, k))}>{l}</button>)}</div>
        </div>
        <div className="cq-card">
          <h3><b>3</b>Filters</h3>
          <p className="cq-hint">Quick flags add the right filter, and join the indicator table when needed. Greyed flags don't apply to the tables you've picked.</p>
          <div className="cq-chips cq-flags">{FLAGS.map(F => { const on = S.filters.some(f => f.flag === F.k); const av = on || flagAvail(D, S, F); return <button type="button" key={F.k} className="cq-sm" aria-pressed={on} disabled={!av} title={av ? undefined : 'Not in these tables'} onClick={() => setS(s => setFlag(D, s, F.k, !on))}>{F.n}</button>; })}</div>
          <p className="cq-hint">Set the word between two filters to <b>or</b> to match either one. Filters linked by <b>or</b> are grouped together (shown with a coloured bar), and each group must still meet the <b>and</b> filters. Use ↑ to move a filter next to the one it belongs with. For lists (is one of), separate values with commas or new lines; text is matched in capitals.</p>
          <div className="cq-filters">{S.filters.length ? filterRows : <p className="cq-empty">No filters yet. Add one to narrow by mode, consignee, SCAC, TCN or any other column.</p>}</div>
          <div className="cq-row"><button type="button" className="cq-sm" onClick={addFilter}>Add filter</button></div>
        </div>
        <div className="cq-card">
          <h3><b>4</b>Output</h3>
          <div className="cq-chips" role="group" aria-label="Output type">
            <button type="button" className="cq-sm" aria-pressed={S.mode !== 'summary'} onClick={() => set({ mode: 'rows', preset: '' })}>List rows</button>
            <button type="button" className="cq-sm" aria-pressed={S.mode === 'summary'} onClick={() => set({ mode: 'summary', preset: '', agg: S.agg || blankAgg() })}>Count and total</button>
          </div>
          {S.mode === 'summary'
            ? <><p className="cq-hint">Counts, totals and averages, one row per breakout value. "{keyLabel(D, S)}" counts each record once, even when a joined table repeats it.</p><SummaryPanel D={D} S={S} set={set} /></>
            : <div className="cq-row">
              <label className="cq-field cq-grow" htmlFor="cq-ocol"><span>Sort by</span><select id="cq-ocol" className="cq-mono" value={S.order.col} onChange={e => set({ order: { ...S.order, col: e.target.value } })}><ColOptions list={ac} blankLabel="No sorting" /></select></label>
              <label className="cq-field" htmlFor="cq-odir"><span>Order</span><select id="cq-odir" value={S.order.dir} onChange={e => set({ order: { ...S.order, dir: e.target.value } })}><option value="DESC">Newest / highest first</option><option value="ASC">Oldest / lowest first</option></select></label>
            </div>}
          <div className="cq-row">
            <label className="cq-field cq-lim" htmlFor="cq-lim"><span>Row limit</span><input id="cq-lim" type="number" min="0" step="100" placeholder="None" value={S.lim} onChange={e => set({ lim: e.target.value })} /></label>
            <label className="cq-field" htmlFor="cq-lims"><span>Limit style</span><select id="cq-lims" value={S.lims} onChange={e => set({ lims: e.target.value })}><option value="fetch">FETCH FIRST (Oracle 12c+)</option><option value="rownum">ROWNUM (any version)</option></select></label>
          </div>
          <div className="cq-opts">
            {[...(S.mode === 'summary' ? [] : [['dist', 'Remove duplicate rows (DISTINCT)']]), ['fmt', 'Show dates as DD-MON-YYYY HH24:MI'], ['semi', 'End with a semicolon']].map(([k, l]) =>
              <label className="cq-chk" key={k}><input type="checkbox" checked={S[k]} onChange={e => set({ [k]: e.target.checked })} />{l}</label>)}
            <label className="cq-field" htmlFor="cq-owner"><span>Schema owner prefix (if your login needs one)</span><input id="cq-owner" className="cq-mono" placeholder="e.g. CMOS" value={S.owner} onChange={e => set({ owner: e.target.value })} /></label>
          </div>
        </div>
      </section>
      <aside className="cq-out">
        <div className="cq-sheet">
          <div className="cq-sheethead"><strong>Oracle SQL</strong><span className="cq-row">
            <button type="button" className="cq-sm" onClick={() => setS(applyPreset(D, PRESETS[0]))}>Reset</button>
            <button type="button" className="cq-sm cq-primary" onClick={copy}>{copied || 'Copy SQL'}</button>
          </span></div>
          <div className="cq-map" aria-label="Tables in this query">{S.tables.map((t, i) => <span key={t.alias} className="cq-mapitem">
            {i > 0 && <span className="cq-k">{t.join.type === 'LEFT' ? '⟜' : '⋈'} {t.join.via}</span>}<span className="cq-t"><i>{t.alias}</i>{t.name}</span>
          </span>)}</div>
          <pre ref={sqlRef} tabIndex={0} aria-label="Generated SQL" data-testid="cmos-sql">{tokenize(sql).map(([k, s], i) => k ? <span key={i} className={`cq-${k}`}>{s}</span> : s)}</pre>
        </div>
        <div className="cq-warn" role="status">{W.length ? W.map(w => <div key={w}>{w}</div>) : <div className="cq-ok">Ready to paste into the CMOS web query.</div>}</div>
      </aside>
    </div>
    <p className="cq-foot">{Object.keys(D.T).length} tables and {Object.values(D.T).reduce((s, t) => s + t.cols.length, 0).toLocaleString()} columns from the CMOS Oracle data tables (DCN 0005ASDD016*.01, 10 May 2019). Table descriptions are short readings of the table names; joins follow the foreign keys listed in that document. Your choices are kept in this browser only.</p>
  </>;
}

function CmosQueryBuilder() {
  const [D, setD] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true; setFailed(false);
    loadDictionary().then(d => { if (live) setD(d); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [attempt]);
  return (
    <div className="cq">
      <header className="cq-header">
        <h3>CMOS Query Builder</h3>
        <p>Pick the data, set the dates, and copy a ready Oracle SQL script into the CMOS web query application.</p>
      </header>
      {D ? <Builder D={D} /> : failed
        ? <p className="cq-load">The table dictionary did not load. <button type="button" className="cq-sm" onClick={() => setAttempt(a => a + 1)}>Try again</button></p>
        : <p className="cq-load">Loading the CMOS table dictionary…</p>}
    </div>
  );
}

export default CmosQueryBuilder;
