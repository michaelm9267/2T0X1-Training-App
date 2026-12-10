import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { analyze, bucket, decodeDoc, decodeItem, decodeOther, fmtDate, orderedUnder, fmtNsn, julian5, lineMeaning, parseCth, tricInfo, tricTitle, ttpcInfo } from './cthLogic';
import { plainLine, plainSummary, TERMS, who } from './cthPlain';
import { chainFor, chainStory } from './cthChain';
import useModalDialog from '../Training/useModalDialog';
import CTH_SAMPLE from './cthSample';
import './cthDecoder.css';

const FILTERS = [['all', 'Everything'], ['in', 'Parts coming in'], ['out', 'Parts going out'], ['due', 'Orders and back orders'], ['conf', 'Signed for'], ['other', 'Record updates (no parts moved)']];

function Parts({ parts }) {
  return <dl className="cth-parts">{parts.map(p => <div key={p.label}><dt>{p.label}</dt><dd><code>{p.value}</code>{p.note && <span>{p.note}</span>}</dd></div>)}</dl>;
}

/* A code that shows its meaning in the app-wide tooltip (Glossary/AcronymTooltip) on hover or keyboard focus. */
function CodeTip({ value, meaning }) {
  if (!meaning) return <code>{value}</code>;
  return <code tabIndex={0} data-code-meaning={meaning} aria-label={`${value}, ${meaning}`}>{value}</code>;
}
const tricTip = (C, code) => C && (tricTitle(C, code) || 'Not in the TRIC table');
const ttpcTip = (C, code) => { const p = C && ttpcInfo(C, code); return p ? `${p[1]} (${p[0]})` : C && 'Not in the TTPC table'; };

/* The whole processing chain a line belongs to, told in plain English, in a modal window. */
function ChainWindow({ C, cth, start, onClose }) {
  const dialog = useRef(null);
  useModalDialog(dialog, onClose);
  const chain = useMemo(() => chainFor(cth.rows, start), [cth, start]);
  const story = useMemo(() => chainStory(C, chain, cth.rows, cth.item), [C, chain, cth]);
  const picked = cth.rows[start];
  return (
    <div className="cmos-overlay" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <article className="cth cth-chain" role="dialog" aria-modal="true" aria-labelledby="cth-chain-title" tabIndex={-1} ref={dialog}>
        <header>
          <h4 id="cth-chain-title">{chain.upkeep ? 'Record upkeep' : 'Processing chain'} for <code>{picked.doc}</code></h4>
          <button type="button" aria-label="Close the chain" onClick={onClose}>×</button>
        </header>
        <section className="cth-chain-story" aria-label="Chain in plain English">
          {story.map(t => <p key={t}>{t}</p>)}
        </section>
        <h5>Step by step, oldest first</h5>
        <ol className="cth-chain-steps">
          {chain.steps.map(({ r, why }) => (
            <li key={r.i} className={`cth-${bucket(r)}${r.i === start ? ' cth-chain-picked' : ''}`}>
              <div className="cth-chain-meta">
                <span>{fmtDate(r.date)}</span><span>TR {r.ser}</span><code>{r.doc}</code>
                <CodeTip value={r.tric} meaning={tricTip(C, r.tric)} /><CodeTip value={r.ttpc} meaning={ttpcTip(C, r.ttpc)} />
              </div>
              <p>{plainLine(C, r, cth.rows)}</p>
              <small>{why}</small>
            </li>
          ))}
        </ol>
        {!chain.upkeep && <p className="cth-hint">How the chain is found: lines on the same document, the delivery confirmation (1SI) that signs for a line, a document or shipment reference one line names and another carries, and back-to-back transaction (TR) serial numbers on the same day, which ILS-S posts when one action triggers the next (a receipt released straight to a waiting customer posts REC, then DOR). Price checks and other record upkeep lines are left out.</p>}
      </article>
    </div>
  );
}

function LineDetail({ C, r, rows, asOf, item }) {
  const d = decodeDoc(C, r.doc, r.date || asOf);
  const o = decodeOther(C, r.other, item);
  const p = ttpcInfo(C, r.ttpc);
  const tric = tricInfo(C, r.tric);
  const link = r.confirms != null ? rows[r.confirms] : r.confirmedBy != null ? rows[r.confirmedBy] : null;
  const prior = julian5(r.dolt);
  return (
    <div className="cth-detail">
      <p className="cth-plain-line"><strong>In plain English:</strong> {plainLine(C, r, rows)}</p>
      <section>
        <h5>The document number: {d.kind.toLowerCase()}</h5>
        <p className="cth-note">{d.kind === 'Base customer document' ? `This request came from ${who(r.doc)}${d.date ? ` on ${fmtDate(d.date)}` : ''}.` : d.kind.startsWith('Requisition') ? `This is an order or shipment belonging to ${who(r.doc)}${d.date ? `, dated ${fmtDate(d.date)}` : ''}.` : d.kind.startsWith('File maintenance') ? 'Not a customer request: supply updating the item\'s own record.' : ''}</p>
        {d.cite && <p className="cth-cite">{d.cite}</p>}
        <Parts parts={d.parts} />
        {d.note && <p className="cth-note">{d.note}</p>}
      </section>
      <section>
        <h5>The codes on this line</h5>
        <dl className="cth-parts">
          <div><dt>TRIC (DIC)</dt><dd><code>{r.tric}</code>{tric.length ? tric.map((t, i) => <span key={i}>{t[0]}{t[1] && <em> ({t[1]})</em>}</span>) : <span>Not in the TRIC table (Table 2.98).{p && ` The TTPC reads "${p[1]}".`}</span>}</dd></div>
          <div><dt>TTPC (TT)</dt><dd><code>{r.ttpc}</code><span>{p ? `${p[0]}: ${p[1]}` : 'Not in the TTPC table (Table 2.112)'}</span></dd></div>
          <div><dt>FIA</dt><dd><code>{r.fia}</code><span>{r.fia === '000' ? 'No accounting entry' : 'Financial inventory accounting code. The codes are listed in DFAS-DE 7077.10-M, not in AFH 23-123 (para 2.3.2.140).'}</span></dd></div>
          {o && <div><dt>{o.label}</dt><dd><code>{o.value}</code>{o.note && <span>{o.note}</span>}</dd></div>}
          <div><dt>Quantity</dt><dd><code>{r.qty}</code></dd></div>
          <div><dt>{r.tric === '1SI' ? 'Serial it confirms' : 'Ending balance'}</dt><dd><code>{r.tric === '1SI' ? `…${r.bal}` : +r.bal}</code>{r.tric === '1SI' && <span>On 1SI lines this column holds the last six digits of the transaction serial being confirmed.</span>}</dd></div>
          {prior && <div><dt>DOLT</dt><dd><code>{r.dolt}</code><span>{fmtDate(prior)}. Read as the item's date of last transaction before this line.</span></dd></div>}
          <div><dt>Transaction serial</dt><dd><code>{r.ser}</code><span>{r.date ? `Processed ${fmtDate(r.date)} (first five digits, YYDDD)` : 'No date in the first five digits'}</span></dd></div>
          {link && <div><dt>{r.confirms != null ? 'Confirms' : 'Confirmed by'}</dt><dd><code>{link.tric} {link.ser}</code><span>{fmtDate(link.date)}</span></dd></div>}
        </dl>
      </section>
    </div>
  );
}

const NO_FIELDS = { from: '', to: '', tric: [], ttpc: [] };

/* A dropdown checklist: tick any number of codes. Nothing ticked means every code is shown. */
function MultiPick({ label, options, picked, onChange }) {
  const box = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  useEffect(() => {
    if (!isOpen) return undefined;
    const away = e => { if (box.current && !box.current.contains(e.target)) setIsOpen(false); };
    const esc = e => { if (e.key === 'Escape') { setIsOpen(false); box.current?.querySelector('summary')?.focus(); } };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [isOpen]);
  const toggle = code => onChange(picked.includes(code) ? picked.filter(c => c !== code) : [...picked, code]);
  const shownAs = !picked.length ? 'All' : picked.length <= 3 ? picked.join(', ') : `${picked.length} picked`;
  return (
    <details ref={box} className="cth-pick" open={isOpen} onToggle={e => setIsOpen(e.currentTarget.open)}>
      <summary aria-label={`${label}: ${shownAs}`}>{label} <strong>{shownAs}</strong></summary>
      <fieldset>
        <legend className="cth-sr">{label}</legend>
        {picked.length > 0 && <button type="button" onClick={() => onChange([])}>Show all</button>}
        {options.map(([code, n, meaning]) => (
          <label key={code}><input type="checkbox" checked={picked.includes(code)} onChange={() => toggle(code)} />
            <code>{code}</code><span>{meaning}</span><small>{n}</small></label>
        ))}
      </fieldset>
    </details>
  );
}
/* 'YYYY-MM-DD' from a date input to a local Date (the rows' dates are local midnight), and back. */
const isoDate = v => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; };
const isoValue = d => d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : undefined;
/* The codes found in one column, most frequent first, with how many lines carry each. */
const tally = (rows, key) => {
  const n = {};
  for (const r of rows) n[r[key]] = (n[r[key]] || 0) + 1;
  return Object.entries(n).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]));
};

function CthDecoder() {
  const [C, setC] = useState(null);
  const [text, setText] = useState('');
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(null);
  const [fields, setFields] = useState(NO_FIELDS);
  const [chainOf, setChainOf] = useState(null);
  const closeChain = useCallback(() => setChainOf(null), []);
  const [fileNote, setFileNote] = useState('');

  useEffect(() => {
    let live = true;
    import('./cthCodes.json').then(m => { if (live) setC(m.default || m); });
    return () => { live = false; };
  }, []);

  const cth = useMemo(() => parseCth(text), [text]);
  const a = useMemo(() => (C && cth.rows.length ? analyze(C, cth) : null), [C, cth]);
  const asOf = cth.asOf || a?.last || new Date();
  const counts = useMemo(() => {
    const n = { all: cth.rows.length };
    for (const r of cth.rows) n[bucket(r)] = (n[bucket(r)] || 0) + 1;
    return n;
  }, [cth]);
  useEffect(() => { setFields(NO_FIELDS); setChainOf(null); }, [text]);
  const choices = useMemo(() => ({ tric: tally(cth.rows, 'tric'), ttpc: tally(cth.rows, 'ttpc') }), [cth]);
  const from = isoDate(fields.from), to = isoDate(fields.to);
  const fieldsOn = Boolean(fields.from || fields.to || fields.tric.length || fields.ttpc.length);
  const shown = cth.rows.filter(r => (filter === 'all' || bucket(r) === filter)
    && (!query || `${r.doc} ${r.other} ${r.tric} ${r.ttpc}`.toUpperCase().includes(query.toUpperCase()))
    && (!fields.tric.length || fields.tric.includes(r.tric)) && (!fields.ttpc.length || fields.ttpc.includes(r.ttpc))
    && (!from || (r.date && r.date >= from)) && (!to || (r.date && r.date <= to)));
  const setField = (k, v) => { setFields(f => ({ ...f, [k]: v })); setOpen(null); };
  const glossary = useMemo(() => {
    if (!C) return [];
    const by = {};
    for (const r of cth.rows) { const k = `${r.tric} ${r.ttpc}`; (by[k] = by[k] || { r, n: 0 }).n++; }
    return Object.values(by).sort((x, y) => y.n - x.n);
  }, [C, cth]);

  const load = e => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
    setFileNote(isPdf ? `Reading ${f.name}…` : '');
    const read = isPdf ? import('./pdfText').then(m => m.pdfToText(f)) : f.text();
    read.then(t => {
      setText(t); setOpen(null);
      setFileNote(isPdf && !parseCth(t).rows.length ? `${f.name} has no text the decoder can read. If it is a scan, copy the text from ILS-S instead.` : '');
    }).catch(() => setFileNote(`Could not read ${f.name}. Try copying the text from ILS-S instead.`));
  };

  return (
    <div className="cth">
      <header className="cth-header">
        <h3>CTH Decoder</h3>
        <p>Upload the ILS-S <strong>NSN CTH Stock Number Inquiry</strong> PDF, or paste its text (select the whole screen and copy it). The decoder explains each line, follows receipts from requisition to delivery confirmation, and totals usage by fiscal year.</p>
        <p className="cth-privacy">Everything runs in this browser. Nothing you upload or paste is sent anywhere or saved.</p>
      </header>

      <div className="cth-input" data-tour="cth-input">
        <label htmlFor="cth-text">CTH text</label>
        <textarea id="cth-text" value={text} onChange={e => { setText(e.target.value); setOpen(null); }} spellCheck="false" rows={text ? 6 : 10}
          placeholder={'5310…FR 01 EA  B  26218 26341 XB3 F01 U WASHER\nFB500062810039   781 1B REC 000004 000004 26341  2634105141\n…'} />
        <div className="cth-actions">
          <button type="button" data-tour="cth-sample" onClick={() => { setText(CTH_SAMPLE); setOpen(null); }}>Load sample</button>
          <label className="cth-file">Upload PDF or text file<input type="file" accept=".pdf,application/pdf,.txt,text/plain" onChange={load} /></label>
          <button type="button" onClick={() => { setText(''); setOpen(null); setQuery(''); setFilter('all'); setFileNote(''); }} disabled={!text}>Clear</button>
          {fileNote && <span className="cth-status" aria-live="polite">{fileNote}</span>}
          {text && <span className="cth-status" role="status">{cth.rows.length} transaction lines read{cth.skipped.length ? `, ${cth.skipped.length} lines not recognized` : ''}</span>}
        </div>
        {cth.skipped.length > 0 && <details className="cth-skipped"><summary>Lines not recognized</summary><pre>{cth.skipped.slice(0, 30).join('\n')}</pre></details>}
      </div>

      {text && !C && <p className="cth-hint">Loading code tables…</p>}
      {text && C && !cth.rows.length && <p className="cth-hint">No transaction lines found. Each line should end with the FIA, TT, DIC, quantity, balance and the 10-digit transaction serial.</p>}

      {C && cth.item && <section className="cth-card" aria-labelledby="cth-item">
        <h4 id="cth-item">{fmtNsn(cth.item.nsn)}{cth.item.mmac && ` ${cth.item.mmac}`} {cth.item.nomen && <span>{cth.item.nomen}</span>}</h4>
        <Parts parts={decodeItem(C, cth.item, asOf)} />
      </section>}

      {a && <section className="cth-card cth-story" aria-labelledby="cth-story" data-tour="cth-story">
        <h4 id="cth-story">In plain English</h4>
        <ul>{plainSummary(C, cth, a, asOf).map((t, i) => <li key={i}>{t}</li>)}</ul>
        <details className="cth-terms">
          <summary>What the words mean</summary>
          <dl>{TERMS.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
        </details>
      </section>}

      {a && <>
        <div className="cth-tiles">
          <div><span>On the shelf after the last change</span><strong>{a.balance ?? '—'}</strong></div>
          <div><span>History covers</span><strong>{a.first ? `${fmtDate(a.first)} – ${fmtDate(a.last)}` : '—'}</strong></div>
          <div><span>Orders received</span><strong>{a.receipts.length}</strong><em>{a.ins.reduce((s, x) => s + x.qty, 0)} units in</em></div>
          <div><span>Issues and shipments out</span><strong>{a.outs.reduce((s, x) => s + x.n, 0)}</strong><em>{a.outs.reduce((s, x) => s + x.qty, 0)} units out</em></div>
          <div><span>Average days for an order to arrive</span><strong>{a.avgDays ?? '—'}</strong></div>
        </div>

        {a.receipts.length > 0 && <section className="cth-card" aria-labelledby="cth-rec">
          <h4 id="cth-rec">Receipts</h4>
          <p className="cth-hint">Every order that arrived, from the day it was placed to the day someone signed for it. "Ordered" comes from the date inside the document number; "Arrived" is the receipt (REC) line; "Signed for" is the delivery confirmation (1SI).</p>
          <div className="cth-scroll"><table>
            <thead><tr><th>Order number</th><th>Ordered for (back order)</th><th>Qty</th><th>Ordered</th><th>Logged as due in</th><th>Arrived</th><th>Signed for</th><th>Days to arrive</th></tr></thead>
            <tbody>{a.receipts.map(x => <tr key={x.row.i}><td><code>{x.doc}</code></td><td>{x.forDoc ? <code>{x.forDoc}</code> : '—'}</td><td>{x.qty}</td><td>{fmtDate(x.docDate) || '—'}</td><td>{fmtDate(x.dueIn) || '—'}</td><td>{fmtDate(x.received)}</td><td>{fmtDate(x.confirmed) || '—'}</td><td>{x.days ?? '—'}</td></tr>)}</tbody>
          </table></div>
        </section>}

        <div className="cth-split">
          <section className="cth-card" aria-labelledby="cth-fy">
            <h4 id="cth-fy">In and out by fiscal year</h4>
            <div className="cth-scroll"><table>
              <thead><tr><th>FY</th><th>Times in</th><th>Units in</th><th>Times out</th><th>Units out</th></tr></thead>
              <tbody>{a.years.map(y => <tr key={y.fy}><td>FY{String(y.fy).slice(2)}</td><td>{y.inN}</td><td>{y.inQty}</td><td>{y.outN}</td><td>{y.outQty}</td></tr>)}</tbody>
            </table></div>
            <p className="cth-hint">Only lines that changed the shelf count. The fiscal year starts 1 October.</p>
          </section>
          <section className="cth-card" aria-labelledby="cth-by">
            <h4 id="cth-by">What moved stock, by type</h4>
            <div className="cth-scroll"><table>
              <thead><tr><th>Direction</th><th>Type (TRIC)</th><th>Times</th><th>Units</th></tr></thead>
              <tbody>{a.ins.map(x => <tr key={'i' + x.tric}><td>In</td><td><code>{x.tric}</code> {lineMeaning(C, { tric: x.tric, ttpc: '1B' }).title}</td><td>{x.n}</td><td>{x.qty}</td></tr>)}
                {a.outs.map(x => <tr key={'o' + x.tric}><td>Out</td><td><code>{x.tric}</code> {lineMeaning(C, { tric: x.tric, ttpc: '1A' }).title}</td><td>{x.n}</td><td>{x.qty}</td></tr>)}</tbody>
            </table></div>
          </section>
        </div>

        <section className="cth-card" aria-labelledby="cth-lines" data-tour="cth-lines">
          <h4 id="cth-lines">Transactions</h4>
          <p className="cth-hint">Newest first, as ILS-S lists them. Press Decode on any line to see every code on it, or click a document number to follow its whole processing chain in plain English.</p>
          <div className="cth-filters" role="group" aria-label="Filter transactions" data-tour="cth-filters">
            {FILTERS.filter(([k]) => k === 'all' || counts[k]).map(([k, l]) => <button type="button" key={k} aria-pressed={filter === k} onClick={() => { setFilter(k); setOpen(null); }}>{l} <span>{counts[k]}</span></button>)}
            <input type="search" aria-label="Search document or code" placeholder="Search document or code" value={query} onChange={e => setQuery(e.target.value)} />
          </div>
          <div className="cth-fields" role="group" aria-label="Filter by field" data-tour="cth-fields">
            <label>From <input type="date" value={fields.from} min={isoValue(a.first)} max={fields.to || isoValue(a.last)} onChange={e => setField('from', e.target.value)} /></label>
            <label>To <input type="date" value={fields.to} min={fields.from || isoValue(a.first)} max={isoValue(a.last)} onChange={e => setField('to', e.target.value)} /></label>
            <MultiPick label="TRIC" picked={fields.tric} onChange={v => setField('tric', v)}
              options={choices.tric.map(([c, n]) => [c, n, (tricTitle(C, c) || 'Not in the TRIC table').split(' / ')[0]])} />
            <MultiPick label="TTPC" picked={fields.ttpc} onChange={v => setField('ttpc', v)}
              options={choices.ttpc.map(([c, n]) => [c, n, ttpcInfo(C, c) ? ttpcInfo(C, c)[0] : 'Not in the TTPC table'])} />
            {fieldsOn && <button type="button" onClick={() => { setFields(NO_FIELDS); setOpen(null); }}>Clear field filters</button>}
            <span className="cth-status" aria-live="polite">Showing {shown.length} of {cth.rows.length}</span>
          </div>
          <div className="cth-scroll"><table className="cth-lines">
            <thead><tr><th>Date</th><th>Document</th><th>TRIC</th><th>TT</th><th>What happened</th><th>Qty</th><th>On shelf</th><th><span className="cth-sr">Details</span></th></tr></thead>
            <tbody>{shown.map(r => {
              const m = lineMeaning(C, r), isOpen = open === r.i;
              return <Fragment key={r.i}>
                <tr className={`cth-${bucket(r)}`}>
                  <td>{fmtDate(r.date)}</td><td><button type="button" className="cth-doclink" data-tour={r === shown[0] ? 'cth-doc' : undefined} aria-label={`Show the chain for document ${r.doc}, TR ${r.ser}`} onClick={() => setChainOf(r.i)}><code>{r.doc}</code></button>{r.other && <small>{orderedUnder(r.other, cth.item) ? `Ordered under ${fmtNsn(orderedUnder(r.other, cth.item))}` : r.other}</small>}</td><td><CodeTip value={r.tric} meaning={tricTip(C, r.tric)} /></td><td><CodeTip value={r.ttpc} meaning={ttpcTip(C, r.ttpc)} /></td>
                  <td>{plainLine(C, r, cth.rows)}<small>{m.title}{m.fromTtpc && ' (from the TTPC; this TRIC is not in the table)'}</small></td><td>{r.qty}</td><td>{r.tric === '1SI' ? '—' : +r.bal}</td>
                  <td><button type="button" data-tour={r === shown[0] ? 'cth-decode' : undefined} aria-expanded={isOpen} aria-label={`${isOpen ? 'Hide' : 'Decode'} line ${r.ser}`} onClick={() => setOpen(isOpen ? null : r.i)}>{isOpen ? 'Hide' : 'Decode'}</button></td>
                </tr>
                {isOpen && <tr className="cth-open"><td colSpan={8}><LineDetail C={C} r={r} rows={cth.rows} asOf={asOf} item={cth.item} /></td></tr>}
              </Fragment>;
            })}</tbody>
          </table></div>
          {!shown.length && <p className="cth-hint">No lines match.</p>}
        </section>

        <section className="cth-card" aria-labelledby="cth-gloss">
          <h4 id="cth-gloss">Every code in this CTH</h4>
          <div className="cth-scroll"><table>
            <thead><tr><th>TRIC</th><th>TTPC</th><th>Lines</th><th>Meaning</th><th>Reference</th></tr></thead>
            <tbody>{glossary.map(({ r, n }) => { const p = ttpcInfo(C, r.ttpc), t = tricInfo(C, r.tric); return <tr key={r.tric + r.ttpc}><td><code>{r.tric}</code></td><td><code>{r.ttpc}</code></td><td>{n}</td>
              <td>{lineMeaning(C, r).title}{p && <small>{p[0]}: {p[1]}</small>}</td><td>{[...new Set(t.map(x => x[1]).filter(Boolean))].join('; ') || '—'}</td></tr>; })}</tbody>
          </table></div>
          {a.unknown.length > 0 && <p className="cth-hint">Not in the TRIC table: {a.unknown.join(', ')}. Their meaning comes from the TTPC on the same line.</p>}
        </section>
      </>}

      {C && <p className="cth-foot">Code tables: {C.source} (AFH 23-123 Vol 1 Tables 2.4, 2.53, 2.98, 2.105, 2.112; DoD 4100.39-M CIIC table; AFMAN 23-122 freeze codes). A job aid, not an authoritative source: check anything you act on in ILS-S and the current publications.</p>}
      {C && chainOf != null && cth.rows[chainOf] && <ChainWindow C={C} cth={cth} start={chainOf} onClose={closeChain} />}
    </div>
  );
}

export default CthDecoder;
