import { Fragment, useEffect, useMemo, useState } from 'react';
import { fmtDate, julian5 } from './cthLogic';
import { GROUPS, julian7 } from './inqFields';
import { decodeHeader, explainField, explainNotice, whatCameBack, inqSummary, parseInq, recordPurpose, recordTitle, SHIPPING_KEYS } from './inqLogic';
import INQ_SAMPLE from './inqSample';
import './cthDecoder.css';

// The INQSN input screen, field by field (ILS-S User's Manual App 13, was AFH 23-123 V2 Pt 2: para 4.20 and Table 4.5).
const SCREEN = [
  ['DoDAAC', 'The supply account to search, normally your base account.', ''],
  ['Stock #', 'The 13-digit NSN, plus the 2-letter MMAC if it has one. If you do not know the supply class (first 4 digits) or the MMAC, they may be left blank.', 'Table 4.5 note 3'],
  ['System Designator', 'Derive lets ILS-S fill it in. Blank returns every system designator for the stock number. It must be filled in to get releveling data or transaction history (retrieval code 4).', 'Table 4.5 note 4'],
  ['Requirements Comp', 'Adds the requirements computation printout: requisitioning objective, reorder point, safety level, days on hand and more.', 'Para 4.23'],
  ['Detail Record Retrieval Cds', 'What to print: item record codes (1, 2, 4, 5, 6, N, Z) and detail codes (ALL, or letters such as I due-ins, O due-outs, L special levels), up to 18 characters. Use the builder below.', 'Tables 4.10 and 4.11, note 6'],
  ['Org Cd / Shop Cd', 'Show only the details for one organization, or one shop in it. Leave the shop blank to see the whole organization.', 'Note 7'],
  ['Reference Data', 'Your desk number, name, office symbol, phone or reason for the inquiry. It prints on the first line of the output.', 'Note 8'],
  ['1st-10th Selected Detail #', 'Specific detail record numbers to print, such as 216 for special levels. Only used with retrieval code Z.', 'Note 12'],
];

function Builder({ I }) {
  const [picked, setPicked] = useState(['1', 'ALL']);
  const toggle = c => setPicked(p => {
    if (p.includes(c)) return p.filter(x => x !== c);
    if (c === 'ALL') return [...p.filter(x => I.retrievalItem[x]), 'ALL'];
    if (I.retrievalDetail[c]) return [...p.filter(x => x !== 'ALL'), c];
    // 1 (complete) and 2 (short) are two formats of the same item record: ILS-S rejects both together (S036).
    if (c === '1' || c === '2') return [...p.filter(x => x !== (c === '1' ? '2' : '1')), c];
    return [...p, c];
  });
  const item = Object.keys(I.retrievalItem).filter(c => picked.includes(c));
  const det = Object.keys(I.retrievalDetail).filter(c => picked.includes(c));
  const code = [...item, ...det].join('');
  return (
    <div className="inq-builder">
      <fieldset><legend>Item record (Table 4.10)</legend>
        {Object.entries(I.retrievalItem).map(([c, t]) => <label key={c} title={t}><input type="checkbox" checked={picked.includes(c)} onChange={() => toggle(c)} /> <code>{c}</code> {t.split('. ')[0].replace(/ with short item record format/, '')}</label>)}
      </fieldset>
      <fieldset><legend>Details (Table 4.11)</legend>
        {Object.entries(I.retrievalDetail).map(([c, t]) => <label key={c}><input type="checkbox" checked={picked.includes(c)} onChange={() => toggle(c)} /> <code>{c}</code> {t}</label>)}
      </fieldset>
      <p className="inq-code" role="status">Type in Detail Record Retrieval Cds: <code>{code || '—'}</code>{code.length > 18 && <strong> Too long: the field holds 18 characters.</strong>}</p>
      <p className="cth-hint">1 and 2 are either/or: checking one clears the other. They are the complete and short versions of the same item record, and ILS-S rejects an inquiry that asks for both (S036 INVALID RETRIEVAL CODE).</p>
      {picked.includes('4') && <p className="cth-hint">With 4, fill in the System Designator box (for example 01), and do not ask for releveling data (Table 4.5 notes 4a and 5a).</p>}
      {picked.includes('Z') && <p className="cth-hint">With Z, list the detail record numbers in the Selected Detail # boxes, for example {['202', '205', '216'].map(n => `${n} (${(I.detail[n] || [''])[0]})`).join(', ')}.</p>}
    </div>
  );
}

function FieldRows({ C, I, rec, asOf, keys, showBlank }) {
  const rows = rec.fields.filter(f => (!keys || keys.includes(f.key)) && (showBlank || f.value)).map(f => explainField(C, I, rec, f.key, f.value, asOf));
  if (!rows.length) return <p className="cth-hint">Nothing filled in.</p>;
  return (
    <div className="cth-scroll"><table className="inq-fields">
      <thead><tr><th>Field</th><th>Value</th><th>What it means</th></tr></thead>
      <tbody>{rows.map((d, i) => <tr key={d.key + i}>
        <td><code>{d.key}</code></td>
        <td><code>{d.value || '(blank)'}</code></td>
        <td><strong>{d.name}</strong>{d.note && <span className="inq-note">{d.note}</span>}{d.plain && <small>{d.plain}</small>}{!d.known && <small>Not in this decoder's field list yet.</small>}</td>
      </tr>)}</tbody>
    </table></div>
  );
}

function ItemRecord({ C, I, rec, asOf, showBlank }) {
  const groups = GROUPS.map(g => ({ g, keys: rec.fields.filter(f => explainField(C, I, rec, f.key, f.value, asOf).group === g).map(f => f.key) })).filter(x => x.keys.length);
  const other = rec.fields.filter(f => !explainField(C, I, rec, f.key, f.value, asOf).group).map(f => f.key);
  return <>
    {groups.map(({ g, keys }) => <details key={g} className="inq-group" open={g === GROUPS[0] || g === GROUPS[1]}>
      <summary>{g}</summary>
      <FieldRows C={C} I={I} rec={rec} asOf={asOf} keys={keys} showBlank={showBlank} />
    </details>)}
    {other.length > 0 && <details className="inq-group"><summary>Other fields</summary><FieldRows C={C} I={I} rec={rec} asOf={asOf} keys={other} showBlank={showBlank} /></details>}
  </>;
}

function SpecialLevels({ C, I, recs, asOf, showBlank }) {
  const [open, setOpen] = useState(null);
  const d = (r, k) => explainField(C, I, r, k, r.get(k), asOf).note;
  const dt = v => { const x = julian7(v); return x ? fmtDate(x) : '—'; };
  return (
    <div className="cth-scroll"><table>
      <thead><tr><th>Document</th><th>Supports (SRD)</th><th>Qty</th><th>Level type</th><th>Directed by</th><th>Why (LJC)</th><th>Approved by</th><th>Loaded / reviewed</th><th><span className="cth-sr">Details</span></th></tr></thead>
      <tbody>{recs.map(r => <Fragment key={r.i}>
        <tr>
          <td><code>{r.get('DOCUMENT-NBR')}</code></td>
          <td>{r.get('SRD') ? <><code>{r.get('SRD')}</code> <small>{d(r, 'SRD')}</small></> : '—'}</td>
          <td>{r.get('AUTH-QTY')}</td>
          <td><code>{r.get('TYPE-LVL-FLG')}</code> <small>{(d(r, 'TYPE-LVL-FLG') || '').split(';')[0]}</small></td>
          <td>{d(r, 'LVL-DIR-CD') || r.get('LVL-DIR-CD')}</td>
          <td><code>{r.get('LVL-JUST-CD')}</code> <small>{d(r, 'LVL-JUST-CD')}</small></td>
          <td>{d(r, 'APPROVAL-FLG') || r.get('APPROVAL-FLG') || '—'}</td>
          <td>{dt(r.get('DTE-LOAD-REV'))}</td>
          <td><button type="button" aria-expanded={open === r.i} aria-label={`${open === r.i ? 'Hide' : 'Show'} every field for ${r.get('DOCUMENT-NBR')}`} onClick={() => setOpen(open === r.i ? null : r.i)}>{open === r.i ? 'Hide' : 'All fields'}</button></td>
        </tr>
        {open === r.i && <tr className="cth-open"><td colSpan={9}><FieldRows C={C} I={I} rec={r} asOf={asOf} showBlank={showBlank} /></td></tr>}
      </Fragment>)}</tbody>
    </table></div>
  );
}

function InqDecoder() {
  const [codes, setCodes] = useState(null);
  const [text, setText] = useState('');
  const [showBlank, setShowBlank] = useState(false);
  const [fileNote, setFileNote] = useState('');

  useEffect(() => {
    let live = true;
    Promise.all([import('./cthCodes.json'), import('./inqCodes.json')]).then(([a, b]) => { if (live) setCodes({ C: a.default || a, I: b.default || b }); });
    return () => { live = false; };
  }, []);

  const inq = useMemo(() => parseInq(text), [text]);
  const { C, I } = codes || {};
  const stamp = inq.header && inq.header.rest.match(/(\d{11})\s*$/);
  const asOf = (stamp && julian5(stamp[1].slice(1, 6))) || new Date();
  const item = inq.records.find(r => r.id === '101');
  const groups = useMemo(() => {
    const by = [];
    for (const r of inq.records.filter(x => x.id !== '101')) {
      let g = by.find(x => x.id === r.id);
      if (!g) by.push(g = { id: r.id, recs: [] });
      g.recs.push(r);
    }
    return by;
  }, [inq]);

  const load = e => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
    setFileNote(isPdf ? `Reading ${f.name}…` : '');
    (isPdf ? import('./pdfText').then(m => m.pdfToText(f)) : f.text()).then(t => {
      setText(t);
      setFileNote(!parseInq(t).records.length ? `${f.name} has no inquiry text the decoder can read. If it is a scan, copy the text from ILS-S instead.` : '');
    }).catch(() => setFileNote(`Could not read ${f.name}. Try copying the text from ILS-S instead.`));
  };

  return (
    <div className="cth">
      <header className="cth-header">
        <h3>INQSN Decoder</h3>
        <p>Upload or paste an ILS-S <strong>stock number inquiry (INQSN)</strong>. The decoder sorts the printout into the item record and its detail records, and explains every field in plain English.</p>
        <p className="cth-privacy">Everything runs in this browser. Nothing you upload or paste is sent anywhere or saved.</p>
      </header>

      {I && <details className="cth-card inq-howto" data-tour="inq-howto">
        <summary><strong>How to run an INQSN</strong> <span>what each box on the input screen does, and a retrieval code builder</span></summary>
        <div className="cth-scroll"><table>
          <thead><tr><th>Screen box</th><th>What to put in it</th><th>Reference</th></tr></thead>
          <tbody>{SCREEN.map(([b, t, r]) => <tr key={b}><td><strong>{b}</strong></td><td>{t}</td><td><small>{r}</small></td></tr>)}</tbody>
        </table></div>
        <p className="cth-hint">References are to Chapter 4 of the ILS-S User's Manual, Appendix 13 (formerly AFH 23-123 Vol 2 Pt 2; same numbering). "156ALL" asks for the complete item record (1), repair cycle records (5), every item in the ISG (6) and all details (ALL).</p>
        <h5>Retrieval code builder</h5>
        <Builder I={I} />
      </details>}

      <div className="cth-input" data-tour="inq-input">
        <label htmlFor="inq-text">INQSN output</label>
        <textarea id="inq-text" value={text} onChange={e => setText(e.target.value)} spellCheck="false" rows={text ? 6 : 10}
          placeholder={'INQSN4730…  01  1ALL      FB…      9…\nITEM RECORD (101)       WHSE-LOC: …\nSTK-NBR: …   SD: 01   UI: EA   SER/BAL: …\n…'} />
        <div className="cth-actions">
          <button type="button" onClick={() => setText(INQ_SAMPLE)}>Load sample</button>
          <label className="cth-file">Upload PDF or text file<input type="file" accept=".pdf,application/pdf,.txt,text/plain" onChange={load} /></label>
          <button type="button" onClick={() => { setText(''); setFileNote(''); }} disabled={!text}>Clear</button>
          {fileNote && <span className="cth-status" aria-live="polite">{fileNote}</span>}
          {text && <span className="cth-status" role="status">{inq.records.length ? `${inq.records.length} records read${inq.ended ? '' : ' (no END OF INQUIRY line: the printout may be cut off)'}` : inq.notices.length ? `ILS-S returned ${inq.notices.length === 1 ? 'an error notice' : `${inq.notices.length} error notices`} instead of records` : 'No records found yet'}</span>}
        </div>
      </div>

      {text && !codes && <p className="cth-hint">Loading code tables…</p>}

      {codes && inq.notices.map((n, k) => { const x = explainNotice(I, n); return (
        <section key={k} className="cth-card inq-notice" aria-labelledby={`inq-notice-${k}`}>
          <h4 id={`inq-notice-${k}`}>{x.headline}</h4>
          {x.lines.map(l => <p key={l}>{l}</p>)}
          {x.problems.length > 0 && <>
            <p><strong>What is wrong with {x.code}:</strong></p>
            <ul>{x.problems.map(p => <li key={p.text}>{p.text} <small>({p.cite})</small></li>)}</ul>
          </>}
        </section>); })}

      {codes && inq.records.length > 0 && <>
        <section className="cth-card cth-story" aria-labelledby="inq-story">
          <h4 id="inq-story">In plain English</h4>
          <ul>{inqSummary(C, I, inq, asOf).map((t, i) => <li key={i}>{t}</li>)}</ul>
        </section>

        {inq.header && <section className="cth-card" aria-labelledby="inq-asked">
          <h4 id="inq-asked">What was asked</h4>
          <dl className="cth-parts">{decodeHeader(C, I, inq.header).map(p => <div key={p.label}><dt>{p.label}</dt><dd><code>{p.value}</code>{p.note && <span>{p.note}</span>}{p.problems && p.problems.map(x => <span key={x.text} className="inq-problem">Problem: {x.text} <small>({x.cite})</small></span>)}</dd></div>)}</dl>
        </section>}

        {inq.header && whatCameBack(I, inq).length > 0 && <section className="cth-card" aria-labelledby="inq-back">
          <h4 id="inq-back">What came back</h4>
          <p className="cth-hint">Each retrieval code asked for, and what the printout returned for it.</p>
          <div className="cth-scroll"><table>
            <thead><tr><th>Code</th><th>Asks for</th><th>Returned</th></tr></thead>
            <tbody>{whatCameBack(I, inq).map(r => <tr key={r.code}><td><code>{r.code}</code></td><td>{r.text}</td>
              <td>{r.got ? `${r.got} record${r.got > 1 ? 's' : ''}` : <><strong>Nothing.</strong> {r.why}</>}</td></tr>)}</tbody>
          </table></div>
        </section>}

        {item && <section className="cth-card" aria-labelledby="inq-ship">
          <h4 id="inq-ship">For shipping</h4>
          <p className="cth-hint">The item record fields transportation cares about: cargo type, freight class, pack, shelf life and hazards.</p>
          <FieldRows C={C} I={I} rec={item} asOf={asOf} keys={SHIPPING_KEYS} showBlank />
        </section>}

        <label className="inq-blank"><input type="checkbox" checked={showBlank} onChange={e => setShowBlank(e.target.checked)} /> Show blank fields</label>

        {item && <section className="cth-card" aria-labelledby="inq-101">
          <h4 id="inq-101">Item record <span>(101)</span></h4>
          <p className="cth-hint">{recordPurpose(I, item)} Field names follow ILS-S User's Manual App 14 (was AFH 23-123 V2 Pt 3), Table 7.2.</p>
          <ItemRecord C={C} I={I} rec={item} asOf={asOf} showBlank={showBlank} />
        </section>}

        {groups.map(g => <section key={g.id} className="cth-card" aria-labelledby={`inq-${g.id}`}>
          <h4 id={`inq-${g.id}`}>{recordTitle(I, g.recs[0])} <span>({g.id}){g.recs.length > 1 ? ` × ${g.recs.length}` : ''}</span></h4>
          {recordPurpose(I, g.recs[0]) && <p className="cth-hint">{recordPurpose(I, g.recs[0])}</p>}
          {g.id === '216' && g.recs.length > 1
            ? <SpecialLevels C={C} I={I} recs={g.recs} asOf={asOf} showBlank={showBlank} />
            : g.recs.map(r => <FieldRows key={r.i} C={C} I={I} rec={r} asOf={asOf} showBlank={showBlank} />)}
        </section>)}

        {inq.skipped.length > 0 && <details className="cth-skipped"><summary>Lines not recognized</summary><pre>{inq.skipped.slice(0, 30).join('\n')}</pre></details>}
      </>}

      {codes && <p className="cth-foot">Field names: ILS-S User's Manual App 14 record layouts (101, 022, 202, 207, 208, 213, 216, 224). Input screen and notices: App 13, Chapters 4 and 7. Appendices 13 and 14 (Sep 2025) replaced AFH 23-123 Vol 2 Parts 2 and 3 with the same numbering. Code tables: {I.source}. A job aid, not an authoritative source: check anything you act on in ILS-S and the current publications.</p>}
    </div>
  );
}

export default InqDecoder;
