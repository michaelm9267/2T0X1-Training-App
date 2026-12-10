import { useEffect, useMemo, useState } from 'react';
import './cthDecoder.css';
import {
  KIND, SOURCE, findEntries, fixCites, mentionsTric, modernOffice, plainTitle, prepare, rangeOf,
  readNotice, searchEntries, sections, steps, whoFixes,
} from './rejectLogic';

const PAGE = 60;
const FILTERS = [['', 'All'], ['REJ', 'Rejects'], ['MGT', 'Management notices']];

function Steps({ list, tric }) {
  if (!list.length) return <p className="cth-hint">The handbook gives no action for this notice. If it is a management notice, it is for information only.</p>;
  return (
    <ol className="rej-steps">
      {list.map((s, i) => {
        const mine = mentionsTric(s.text, tric) || s.sub.some(x => mentionsTric(x, tric));
        return <li key={i} className={mine ? 'rej-mine' : undefined}>
          {mine && <span className="rej-badge">Your TRIC {tric}</span>}
          <span>{s.text}</span>
          {s.sub.length > 0 && <ol type="a">{s.sub.map((x, j) => <li key={j}>{x}</li>)}</ol>}
        </li>;
      })}
    </ol>
  );
}

function DistTable({ table, tric }) {
  const [title, rows] = table;
  return (
    <div className="cth-scroll">
      <table className="rej-dist">
        <caption>{title.replace(/\.$/, '')}: which office works it for each TRIC</caption>
        <thead><tr><th>TRIC</th><th>Office</th></tr></thead>
        <tbody>{rows.map(([office, trics], i) => {
          const mine = tric && trics.split(/[/,\s]+/).includes(tric);
          return <tr key={i} className={mine ? 'rej-mine' : undefined}><td><code>{trics || '—'}</code>{mine && <span className="rej-badge">Your TRIC</span>}</td><td>{modernOffice(office)}</td></tr>;
        })}</tbody>
      </table>
    </div>
  );
}

function Handbook({ e }) {
  return (
    <div className="rej-raw">
      {e.blocks.map((b, i) => b[0] === 'label' ? <h6 key={i}>{b[1]}</h6>
        : b[0] === 'table' ? <DistTable key={i} table={b[1]} />
          : <p key={i} className={b[0] === 'note' ? 'rej-note' : undefined}>{b[0] === 'note' ? 'Note: ' : ''}{fixCites(b[1])}</p>)}
    </div>
  );
}

function Detail({ e, notice, quick }) {
  const s = sections(e);
  const k = KIND[e.kind] || KIND.REJ;
  const who = whoFixes(e);
  const tric = notice && notice.id === e.id ? notice.tric : '';
  const plain = plainTitle(e.title);
  const fmt = [...s.FORMAT, ...s.TRIC];
  return (
    <section className="cth-card rej-detail" aria-label={`${e.id} ${e.kind}`}>
      <div className="rej-title">
        <span className={`rej-kind rej-${e.kind}`}>{e.id} {e.kind}</span>
        <h4>{plain}</h4>
        {plain.toUpperCase() !== e.title.toUpperCase() && <p className="cth-hint">Prints as: <code>{e.title}</code></p>}
      </div>

      <p className={`rej-banner rej-${e.kind}`}><strong>{k.label}: {k.short}</strong> {k.long}</p>

      {notice && notice.id === e.id && (notice.func || notice.tric || notice.suspense) && <div className="rej-box">
        <h5>From the notice you pasted</h5>
        <ul>
          {notice.tric && <li>The input image starts with <code>{notice.tric}</code>, so the transaction that rejected was a <strong>{notice.tric}</strong>. Steps and offices for {notice.tric} are marked below.</li>}
          {notice.func && <li><code>{notice.func}</code> is the input function number (positions 1-3) and <code>{e.id}</code> is the reject number (positions 4-6) (App 13 Table 7.2).</li>}
          {notice.suspense && <li><code>SUS</code> means ILS-S wrote this reject to the daily reject suspense area, so it will stay on the reject listing until it is cleared (App 13 Table 7.2 Note 5).</li>}
        </ul>
      </div>}

      {quick && <div className="rej-box rej-quick">
        <h5>Quick fix at Inbound Cargo</h5>
        <p>{quick[2]}</p>
        <p className="cth-cite">Worked by: {quick[3]}. Source: {quick[4]}.</p>
      </div>}

      <h5>How to fix it</h5>
      <Steps list={steps(e)} tric={tric} />
      <p className="cth-hint">When it is fixed, input the transaction again. If the same reject comes back, take it to the office below.</p>

      {s.notes.length > 0 && <div className="rej-notes">{s.notes.map((n, i) => <p key={i} className="rej-note"><strong>Note:</strong> {fixCites(n)}</p>)}</div>}

      <h5>Who works it</h5>
      {who.length ? <ul className="rej-who">{who.map((w, i) => <li key={i}>{w.code && <code>{w.code}</code>} {w.text}</li>)}</ul>
        : !s.tables.length && <p className="cth-hint">The handbook names no office. Start with whoever input the transaction, then LRS Customer Service.</p>}
      {s.tables.map((t, i) => <DistTable key={i} table={t} tric={tric} />)}

      {fmt.length > 0 && <details className="cth-terms">
        <summary>What prints with this notice</summary>
        {fmt.map((b, i) => <p key={i} className="cth-note">{fixCites(b[1])}</p>)}
      </details>}

      <details className="cth-terms">
        <summary>Handbook text, word for word</summary>
        <Handbook e={e} />
      </details>

      <p className="cth-cite">{rangeOf(e.id)}. Source: ILS-S User's Manual App 13, para {e.para}, page {e.page}.</p>
    </section>
  );
}

function RejectGuide() {
  const [data, setData] = useState(null);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('');
  const [picked, setPicked] = useState(null);
  const [limit, setLimit] = useState(PAGE);

  useEffect(() => {
    let live = true;
    Promise.all([import('./rejects.json'), import('./receiptCodes.json')])
      .then(([a, r]) => { if (live) setData({ ...prepare(a.default || a), R: r.default || r }); });
    return () => { live = false; };
  }, []);

  const notice = useMemo(() => readNotice(query), [query]);
  const fromNotice = useMemo(() => (data && notice ? findEntries(data.entries, notice) : []), [data, notice]);
  const list = useMemo(() => {
    if (!data) return [];
    if (fromNotice.length) return fromNotice;
    return searchEntries(data.entries, /\n/.test(query) ? '' : query, kind);
  }, [data, query, kind, fromNotice]);

  if (!data) return <p className="cth-hint">Loading the reject list…</p>;

  const quickMap = Object.fromEntries(data.R.rejects.map(r => [r[0], r]));
  const current = (picked && data.entries.find(e => e.key === picked)) || (fromNotice.length === 1 ? fromNotice[0] : null);
  const pick = e => setPicked(e.key);
  const typed = query.trim();
  const counts = { REJ: data.entries.filter(e => e.kind === 'REJ').length, MGT: data.entries.filter(e => e.kind === 'MGT').length };

  return (
    <div className="cth rej">
      <header className="cth-header">
        <h3>Reject Guide</h3>
        <p>Every reject and management notice in the ILS-S User's Manual ({counts.REJ.toLocaleString()} rejects and {counts.MGT.toLocaleString()} management notices), with step-by-step fixes. Type the reject number, search for words from the notice, or paste the whole notice.</p>
      </header>

      <div className="cth-input" data-tour="rej-input">
        <label htmlFor="rej-q">Reject number, words, or the whole notice</label>
        <textarea id="rej-q" rows={3} spellCheck={false} placeholder={'356   or   due-in not loaded   or paste:\nREC FB4877...\n123356 REJ DUE-IN DETAIL NOT LOADED'}
          value={query} onChange={ev => { setQuery(ev.target.value); setPicked(null); setLimit(PAGE); }} />
        <div className="cth-actions">
          <div className="cth-filters" role="group" aria-label="Kind of notice">
            {FILTERS.map(([v, l]) => <button type="button" key={l} aria-pressed={kind === v} onClick={() => { setKind(v); setPicked(null); }}>{l}</button>)}
          </div>
          {typed && <button type="button" onClick={() => { setQuery(''); setPicked(null); }}>Clear</button>}
        </div>
      </div>

      {!typed && !current && <section className="cth-card" aria-label="Common at Inbound">
        <h4>Common at Inbound Cargo</h4>
        <p className="cth-hint">The receipt rejects DAFI 24-602V2 Table A9.8 calls out. Pick one to see the fix.</p>
        <div className="rej-chips">{data.R.rejects.map(r => {
          const e = data.entries.find(x => x.id === r[0]);
          return e && <button type="button" key={r[0]} onClick={() => pick(e)}><code>{r[0]}</code> {r[1]}</button>;
        })}</div>
      </section>}

      {!typed && !current && <details className="cth-card cth-terms">
        <summary>How to read a reject notice</summary>
        <pre className="rej-sample">{'REC FB4877 5340 ...                     <- line 1: what you input (first 3 = TRIC)\n123356 REJ DUE-IN DETAIL NOT LOADED     <- function 123, reject 356, REJ or MGT, the phrase\nDATE 5340 TIME 1012:33 ... SUS          <- date, time, SUS = saved to the reject suspense'}</pre>
        <ul className="rej-list">
          <li><strong>REJ</strong> (reject): nothing processed. Every record was put back the way it was. Fix it and input it again (para 7.3).</li>
          <li><strong>MGT</strong> (management notice): the input processed. Someone needs to look at a condition, or it is for information only (para 7.4).</li>
          <li>The office after the dash on the phrase (for example <code>– INITIATOR</code> or <code>– LGSCD</code>) is who works it (para 7.8).</li>
          <li>Numbers 001-249 are file maintenance, 250-499 are everyday transactions like receipts and issues, 500-649 are reports, 650-849 are console operator rejects. Letters in front (F, I, R, S, P) mark notices printed by a program directly (para 7.5, 7.6).</li>
        </ul>
        <p className="cth-cite">Source: {SOURCE}, Section 7A.</p>
      </details>}

      {typed && !current && <section className="cth-card" aria-label="Matching notices">
        <h4>{list.length ? `${list.length.toLocaleString()} matching ${list.length === 1 ? 'notice' : 'notices'}` : 'No notice matches'}</h4>
        {!list.length && <p className="cth-hint">Try the number alone (356), fewer words, or check the letter in front (S036, F001).</p>}
        <ul className="rej-results">{list.slice(0, limit).map(e => <li key={e.key}>
          <button type="button" onClick={() => pick(e)}>
            <span className={`rej-kind rej-${e.kind}`}>{e.id} {e.kind}</span>
            <span>{plainTitle(e.title)}</span>
            {quickMap[e.id] && <em>Inbound</em>}
          </button>
        </li>)}</ul>
        {list.length > limit && <button type="button" className="code-more" onClick={() => setLimit(l => l + PAGE)}>Show {Math.min(PAGE, list.length - limit)} more</button>}
      </section>}

      {fromNotice.length > 1 && !picked && <p className="cth-status" role="status">{notice.id} is used for more than one notice. Pick the one whose words match yours.</p>}

      {current && <>
        <div className="cth-actions">
          <button type="button" onClick={() => { setPicked(null); if (fromNotice.length === 1) setQuery(''); }}>{typed && fromNotice.length !== 1 ? 'Back to the list' : 'Back'}</button>
        </div>
        <Detail e={current} notice={notice} quick={quickMap[current.id]} />
      </>}

      <p className="cth-foot">Source: {SOURCE} (15 Sep 2025); quick fixes from DAFI 24-602V2 Table A9.8. Office names follow the manual's notes: GLSC is now AFMC SCM-R and LGSPC is now LGLOS. A job aid, not an authoritative source: check anything you act on in the current publications.</p>
    </div>
  );
}

export default RejectGuide;
