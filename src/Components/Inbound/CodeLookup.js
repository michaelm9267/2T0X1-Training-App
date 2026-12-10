import { useEffect, useMemo, useState } from 'react';
import './cthDecoder.css';
import { NOTICES } from './inqLogic';
import { modernCite } from './sources';
import materialCodes from './materialCodes.json';
import { ITC, LABEL_AUTH, SLAR_CC, SRC as SHELF_SRC } from './shelfLife';

const pad = n => String(n).padStart(3, '0');
const uniq = a => [...new Set(a.filter(Boolean))];

const materialTables = [
  ['ujc', 'Requisitions', 'Urgency justification codes (UJC)', 'Combines urgency of need with the reason for an issue request. MICAP entries also identify the condition reported.', 12, 'Table 5.9'],
  ['und', 'Requisitions', 'Urgency of need designators (UND)', 'How much the shortage affects the mission or training.', 12, 'Table 5.8'],
  ['fad', 'Requisitions', 'Force activity designators (FAD)', 'An assigned activity designation used with UND to determine requisition priority.', 12, 'Paras 5.2.5.1.1 and 5.2.7, and Figure 5.7'],
  ['priority', 'Requisitions', 'Requisition priority designators (PD)', 'The requisition priority assigned for each FAD and UND combination.', 12, 'Figure 5.7'],
  ['routing', 'Requisitions', 'Routing identifier codes (RIC / RID)', 'Routing identifiers used by the Standard Procurement System (SPS).', 14, 'Table 4.29'],
  ['afStatus', 'Requisitions', 'Intra-Air Force status codes', 'Status messages used within the Air Force supply system.', 12, 'Table 5.98'],
  ['baseStatus', 'Requisitions', 'Intra-base status codes', 'Status messages for local materiel management transactions.', 12, 'Table 5.99'],
  ['dueOutNonstock', 'Due-outs and denials', 'Non-stocked item due-out cause codes', 'Why a customer is waiting for an item the base does not stock.', 12, 'Table 5.24'],
  ['dueOutStock', 'Due-outs and denials', 'Stocked item due-out cause codes', 'Why a customer is waiting for an item the base normally stocks.', 12, 'Table 5.25'],
  ['dueOutSpecial', 'Due-outs and denials', 'Special-purpose due-out cause codes', 'Special reporting reasons for a due-out.', 12, 'Table 5.26'],
  ['denial', 'Due-outs and denials', 'Redistribution order denial codes', 'Why the base could not fill a redistribution order.', 12, 'Table 2.55'],
  ['micapCondition', 'MICAP', 'MICAP condition codes', 'Which mission-capability condition was reported for the equipment.', 12, 'Table 5.31'],
  ['micapHour', 'MICAP', 'MICAP hour codes', 'The time window for the start or stop of a MICAP incident.', 12, 'Table 5.32'],
  ['micapDelete', 'MICAP', 'MICAP delete and termination codes', 'Why a MICAP incident was closed or removed.', 12, 'Table 5.33'],
  ['micapAdvice', 'MICAP', 'MICAP advice codes', 'Why a MICAP transaction was reported or updated.', 12, 'Table 5.34'],
  ['micapError', 'MICAP', 'MICAP error codes', 'Which field a MICAP error transaction identifies.', 12, 'Table 5.41'],
  ['difmStatus', 'Maintenance and turn-in', 'Due-in from maintenance (DIFM) status codes', 'Where a repair-cycle item is or what it is waiting for.', 12, 'Table 4.1'],
  ['actionTaken', 'Maintenance and turn-in', 'Maintenance and supply action taken codes (MATC)', 'What happened to the item before turn-in or why it could not be repaired locally.', 12, 'Table 4.3'],
].map(([id, group, title, what, appendix, reference]) => ({
  id, group, title, what,
  cite: `ILS-S User's Manual App ${appendix}, ${reference}`,
  rows: () => materialCodes[id],
}));

/* Code tables for the decoders and the standalone lookup.
   rows() returns [code, meaning, more detail]. src names the table in the code files; cite is used when there is none. */
export const CATALOG = [
  { id: 'tric', group: 'Transactions', title: 'TRIC / DIC', what: 'The three-character code for the kind of transaction on a CTH line: REC is a receipt, ISU an issue, A01 a requisition.', src: 'C', rows: ({ C }) => Object.entries(C.tric).map(([k, v]) => [k, uniq(v.map(x => x[0])).join(' / '), uniq(v.map(x => modernCite(x[1]))).join('; ')]) },
  { id: 'ttpc', group: 'Transactions', title: 'TTPC (TT)', what: 'The two-character code for what a transaction did to the records: 1B stock went up, 1A stock went down, 1V order added.', src: 'C', rows: ({ C }) => Object.entries(C.ttpc).map(([k, v]) => [k, v[1] || v[0], v[1] ? v[0] : '']) },
  { id: 'activity', group: 'Document numbers', title: 'Activity codes', what: 'The first letter of a customer document number: what kind of request it is or who it is for.', src: 'C', rows: ({ C }) => Object.entries(C.activity) },
  { id: 'org', group: 'Document numbers', title: 'Organization codes', what: 'Positions 2-4 of a customer document number. Ranges are set aside for kinds of units.', src: 'C', rows: ({ C }) => C.org.map(([lo, hi, d]) => [lo === hi ? pad(lo) : `${pad(lo)}-${pad(hi)}`, d]) },
  { id: 'shop', group: 'Document numbers', title: 'Shop codes (suggested)', what: 'Positions 5-6 of a customer document number. Each organization assigns its own; these are the suggested meanings.', src: 'C', rows: ({ C }) => Object.entries(C.shop) },
  { id: 'status', group: 'Requisitions', title: 'Supply status codes', what: 'What the source of supply says about an order: back ordered, shipped, cancelled and so on.', src: 'I', rows: ({ I }) => Object.entries(I.status) },
  { id: 'advice', group: 'Requisitions', title: 'Advice codes', what: 'Special instructions sent with a requisition, such as "do not substitute" or "fill or kill".', src: 'I', table: 'adviceReq', rows: ({ I }) => Object.entries(I.advice) },
  { id: 'signal', group: 'Requisitions', title: 'Signal codes', what: 'Who the materiel ships to and who pays for it.', src: 'I', rows: ({ I }) => Object.entries(I.signal) },
  { id: 'demand', group: 'Requisitions', title: 'Demand codes', what: 'Whether a request counts as recurring demand toward the stock level.', src: 'I', rows: ({ I }) => Object.entries(I.demand).map(([k, v]) => [k, v[0], v[1]]) },
  { id: 'mode', group: 'Shipping and handling', title: 'Mode of shipment codes', what: 'How a shipment first moved: truck, air, parcel post, local delivery and so on.', src: 'I', rows: ({ I }) => Object.entries(I.mode) },
  { id: 'cond', group: 'Shipping and handling', title: 'Supply condition codes', what: 'Whether materiel is ready to issue, needs work, or is condemned.', src: 'I', rows: ({ I }) => Object.entries(I.cond).map(([k, v]) => [k, v[0], v[1]]) },
  { id: 'tcc', group: 'Shipping and handling', title: 'Type cargo codes', what: 'Tells transportation what kind of cargo an item is: hazardous, ESD-sensitive, general cargo and so on.', src: 'I', rows: ({ I }) => Object.entries(I.tcc).map(([k, v]) => [k, v[0], v[1]]) },
  { id: 'qup', group: 'Shipping and handling', title: 'Quantity unit pack (QUP)', what: 'How many units come in one pack from the source of supply.', src: 'I', rows: ({ I }) => Object.entries(I.qup).map(([k, v]) => [k, /^\d+$/.test(v) ? `${v} per pack` : v]) },
  { id: 'shelf', group: 'Shipping and handling', title: 'Shelf-life codes', what: 'How long an item stays usable in storage.', src: 'I', rows: ({ I }) => Object.entries(I.shelf) },
  { id: 'itc', group: 'Shipping and handling', title: 'Shelf-life inspection type codes (ITC)', what: 'What a Type II (extendable) shelf-life item needs before its date can be extended. Visual inspection is always needed, so ILS-S keeps one code.', cite: SHELF_SRC.itc, rows: () => Object.entries(ITC).map(([k, [m, d]]) => [k, m, d]) },
  { id: 'slarCc', group: 'Shipping and handling', title: 'Shelf-life condition codes on the SLAR', what: 'The condition codes ILS-S puts on Shelf Life Asset Records as shelf life runs out, including the internal-only U.', cite: "ILS-S User's Manual Ch 41, Table 41-1 and Table 41-5", rows: () => SLAR_CC },
  { id: 'slAuth', group: 'Shipping and handling', title: 'Shelf-life extension label authority', what: 'The authority entered on a DD Form 2477 shelf-life extension label.', cite: SHELF_SRC.label, rows: () => LABEL_AUTH },
  { id: 'hmic', group: 'Shipping and handling', title: 'Hazardous materiel codes (HMIC)', what: 'Whether hazardous materiel data exists for an item.', src: 'I', rows: ({ I }) => Object.entries(I.hmic) },
  { id: 'ciic', group: 'Shipping and handling', title: 'Controlled inventory item codes (CIIC)', what: 'Security and handling control for an item.', src: 'C', rows: ({ C }) => Object.entries(C.ciic).map(([k, v]) => [k, v.join(' ')]) },
  { id: 'demil', group: 'Shipping and handling', title: 'DEMIL codes', what: 'Whether an item must be demilitarized before disposal, and how.', src: 'I', rows: ({ I }) => Object.entries(I.demil) },
  { id: 'pmic', group: 'Shipping and handling', title: 'Precious metals codes', what: 'Whether an item contains gold, silver or platinum.', src: 'I', rows: ({ I }) => Object.entries(I.pmic) },
  { id: 'errcd', group: 'Item record', title: 'ERRCD', what: 'Whether an item is used up or repaired, and at what level.', src: 'C', rows: ({ C }) => Object.entries(C.errcd).map(([k, e]) => [k, `${k[0] === 'X' ? 'Expendable' : 'Nonexpendable'}, ${e[5].toLowerCase()}`, `ERRC designator ${e[0]}. Authorized repair: user ${e[2]}, field ${e[3]}, depot ${e[4]}.`]) },
  { id: 'fsc', group: 'Item record', title: 'Federal supply classes (FSC)', what: 'The first four digits of a stock number: what kind of item it is.', src: 'C', rows: ({ C }) => Object.entries(C.fsc) },
  { id: 'aac', group: 'Item record', title: 'Acquisition advice codes (AAC)', what: 'How an item may be bought or requisitioned, and any limits on that.', src: 'I', rows: ({ I }) => Object.entries(I.aac) },
  { id: 'budget', group: 'Item record', title: 'Budget codes', what: 'Which pot of money pays for an item.', src: 'I', rows: ({ I }) => Object.entries(I.budget).map(([k, v]) => [k, v[2], v.slice(0, 2).filter(Boolean).join(' · ')]) },
  { id: 'freeze', group: 'Item record', title: 'Freeze codes', what: 'A freeze stops normal processing on an item record until someone clears it.', src: 'C', rows: ({ C }) => Object.entries(C.freeze) },
  { id: 'eex', group: 'Item record', title: 'Excess exception codes (EEX)', what: 'Special handling when the base has more than it needs.', src: 'I', rows: ({ I }) => Object.entries(I.eex) },
  { id: 'iex', group: 'Item record', title: 'Issue exception codes (IEX)', what: 'Special handling when an item is issued.', src: 'I', rows: ({ I }) => Object.entries(I.iex).map(([k, v]) => [k, v.replace(/^\*/, '')]) },
  { id: 'rex', group: 'Item record', title: 'Requisition exception codes (REX)', what: 'Limits on how an item is reordered.', src: 'I', rows: ({ I }) => Object.entries(I.rex) },
  { id: 'sex', group: 'Item record', title: 'Shipment exception codes (SEX)', what: 'Stops or changes automatic shipments of an item.', src: 'I', rows: ({ I }) => Object.entries(I.sex) },
  { id: 'xcs', group: 'Item record', title: 'Excess cause codes', what: 'Why the base has excess of an item.', cite: 'AFH 23-123 Vol 1, Table 2.35', rows: ({ I }) => Object.entries(I.xcs) },
  { id: 'spc', group: 'Stock levels', title: 'Stockage priority codes (SPC)', what: 'How an item\'s stockage is prioritized and when it is downgraded.', cite: 'AFH 23-123 Vol 2 Pt 1, Table 2.36', rows: ({ I }) => Object.entries(I.spc) },
  { id: 'tlf', group: 'Stock levels', title: 'Type level flags', what: 'What kind of special level it is: minimum, maximum or fixed, and how it reorders.', cite: 'AFH 23-123 Vol 2 Pt 1, Table 2.24', rows: ({ I }) => Object.entries(I.tlf).map(([k, v]) => [k, v, I.tlfLong[k]]) },
  { id: 'ljc', group: 'Stock levels', title: 'Level justification codes (LJC)', what: 'Why the base is allowed to keep a special level.', cite: 'AFH 23-123 Vol 2 Pt 1, Table 2.30', rows: ({ I }) => Object.entries(I.ljc) },
  { id: 'approval', group: 'Stock levels', title: 'Level approval flags', what: 'Who approved a special level.', cite: 'AFH 23-123 Vol 2 Pt 1, Table 2.31', rows: ({ I }) => Object.entries(I.approval) },
  { id: 'srd', group: 'Stock levels', title: 'Standard reporting designators (SRD)', what: 'The weapon system or equipment a level or demand supports.', cite: 'Standard Reporting Designator Listing', rows: ({ I }) => Object.entries(I.srd).map(([k, v]) => [k, v[1] || v[0], v[1] && v[0] ? `Weapon system: ${v[0]}` : '']) },
  { id: 'tex', group: 'Receiving', title: 'Transaction exception codes (TEX)', what: 'The one-character code in position 51 that tells ILS-S to handle an input differently. The same letter means different things on different TRICs; receipt (REC) rows add what DAFI 24-602V2 says to do.', src: 'R',
    rows: ({ R }) => R.tex.map(([c, t, f]) => [c, `${t}: ${f}`, t.split('/').includes('REC') && R.texRec[c] ? `${R.texRec[c][0]} (${R.texRec[c][1]})` : '']) },
  { id: 'rejects', group: 'Receiving', title: 'Common receipt rejects', what: 'Reject numbers Inbound Cargo sees most, what they mean and what to do.', src: 'R', rows: ({ R }) => R.rejects.map(([n, m, fix, who, src]) => [n, m, `${fix} Worked by: ${who}. (${src})`]) },
  { id: 'recNotices', group: 'Receiving', title: 'Receipt notices', what: 'The management notices a receipt can print, and where each one goes.', src: 'R', rows: ({ R }) => R.recNotices.map(([c, m, src]) => [c, m, src]) },
  { id: 'variance', group: 'Receiving', title: 'Quantity variance and receipt flags', what: 'Flags that say a receipt was over, short, excess, partial, final or a replacement.', src: 'R', rows: ({ R }) => R.variance.map(([c, m, src]) => [c, m, src]) },
  { id: 'sdr', group: 'Receiving', title: 'Receipts ILS-S flags for an SDR', what: 'The TTPC (8A or 9X) and other codes that make ILS-S build a supply discrepancy report record for a receipt.', src: 'R', rows: ({ R }) => R.sdr },
  { id: 'recScreens', group: 'Receiving', title: 'Receipt screens', what: 'Which ILS-S screen to use for each kind of receipt.', src: 'R', rows: ({ R }) => R.recScreens.map(([k, inq, proc]) => [proc, k, inq ? `Inquiry screen: ${inq}` : 'No inquiry screen']) },
  { id: 'timeGoals', group: 'Receiving', title: 'Receipt and pick-up time standards', what: 'How fast a receipt should be processed, and how fast the customer should pick it up.', src: 'R', rows: ({ R }) => R.timeGoals.map(([k, m, t]) => [k, m, `DAFI 24-602V2, ${t}`]) },
  { id: 'notices', group: 'Inquiries', title: 'Inquiry notices (S-numbers)', what: 'Notices an INQSN can print instead of, or after, the records you asked for.', src: 'R', rows: () => Object.entries(NOTICES).map(([c, [m, para]]) => [c, m, `Para ${para}`]) },
  { id: 'retrievalItem', group: 'Inquiries', title: 'INQ item record retrieval codes', what: 'Codes typed on the INQSN screen to choose which item record output you get.', src: 'I', table: 'retrieval', rows: ({ I }) => Object.entries(I.retrievalItem) },
  { id: 'retrievalDetail', group: 'Inquiries', title: 'INQ detail retrieval codes', what: 'Codes typed on the INQSN screen to choose which detail records print.', cite: 'AFH 23-123 Vol 2 Pt 2, Table 4.11', rows: ({ I }) => Object.entries(I.retrievalDetail) },
  { id: 'detail', group: 'Inquiries', title: 'Detail record numbers', what: 'The three-digit number in brackets after each record on an inquiry, such as (216).', src: 'I', rows: ({ I }) => Object.entries(I.detail).map(([k, v]) => [k, v[0], v[1]]) },
  { id: 'typeRecord', group: 'Inquiries', title: 'Type detail codes', what: 'The one-letter DTL-REC-TYPE on a detail record.', src: 'I', rows: ({ I }) => Object.entries(I.typeRecord) },
  ...materialTables,
];
export const GROUP_ORDER = uniq(CATALOG.map(t => t.group));

export function cite(t, C, I, R) {
  if (t.cite) return modernCite(t.cite);
  const tables = { C: C && C.tables, I: I && I.tables, R: R && R.tables }[t.src];
  return modernCite((tables && tables[t.table || t.id]) || '');
}

/* Ranks a row against a query: exact code first, then code prefix, then a match in the wording. */
export function rank(row, q) {
  const code = String(row[0]).toUpperCase(), Q = q.toUpperCase();
  if (code === Q) return 0;
  if (code.startsWith(Q)) return 1;
  if (row.slice(1).some(x => x && String(x).toUpperCase().includes(Q))) return 2;
  return -1;
}
export function search(rows, q) {
  return rows.map(r => [rank(r, q), r]).filter(([s]) => s >= 0).sort((a, b) => a[0] - b[0]).map(([, r]) => r);
}

function tableMatches(title, query) {
  if (query.length < 2) return false;
  const words = title.toUpperCase().match(/[A-Z0-9]+/g);
  const term = query.toUpperCase();
  return words.includes(term) || (term.length >= 3 && words.join(' ').includes(term));
}

function matchingRows(table, query) {
  if (!query) return table.data;
  const matches = search(table.data, query);
  return tableMatches(table.title, query) ? [...matches, ...table.data.filter(row => !matches.includes(row))] : matches;
}

const PAGE = 200;

function Rows({ rows, limit }) {
  return (
    <div className="cth-scroll"><table className="code-rows">
      <thead><tr><th>Code</th><th>Meaning</th></tr></thead>
      <tbody>{rows.slice(0, limit).map((r, i) => <tr key={r[0] + i}><td><code tabIndex={0} data-code-meaning={r[1]} aria-label={`${r[0]}, ${r[1]}`}>{r[0]}</code></td><td>{r[1]}{r[2] && <small>{r[2]}</small>}</td></tr>)}</tbody>
    </table></div>
  );
}

function CodeLookup() {
  const [codes, setCodes] = useState(null);
  const [table, setTable] = useState('all');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);

  useEffect(() => {
    let live = true;
    Promise.all([import('./cthCodes.json'), import('./inqCodes.json'), import('./receiptCodes.json')])
      .then(([a, b, r]) => { if (live) setCodes({ C: a.default || a, I: b.default || b, R: r.default || r }); });
    return () => { live = false; };
  }, []);

  const tables = useMemo(() => (codes ? CATALOG.map(t => ({ ...t, data: t.rows(codes) })) : []), [codes]);
  const q = query.trim();
  const current = tables.find(t => t.id === table);
  const hits = useMemo(() => (q ? tables.map(t => ({ t, rows: matchingRows(t, q) })).filter(x => x.rows.length) : []), [tables, q]);
  const total = tables.reduce((s, t) => s + t.data.length, 0);
  const pick = id => { setTable(id); setLimit(PAGE); };

  if (!codes) return <p className="cth-hint">Loading code tables…</p>;
  const { C, I, R } = codes;
  const shown = current ? matchingRows(current, q) : [];

  return (
    <div className="cth" data-glossary="supply">
      <header className="cth-header">
        <h3>Code Lookup</h3>
        <p>Supply and receiving reference: {total.toLocaleString()} codes in {tables.length} tables. Search for a code (BB, 1B, XB3, A22), a table name or acronym (UJC, MICAP), or a word (back ordered, hazardous).</p>
      </header>

      <div className="code-bar" data-tour="code-bar">
        <input type="search" aria-label="Search codes and meanings" placeholder="Search a code or a word" value={query} onChange={e => { setQuery(e.target.value); setLimit(PAGE); }} />
        <select aria-label="Table" value={table} onChange={e => pick(e.target.value)}>
          <option value="all">All tables</option>
          {GROUP_ORDER.map(g => <optgroup key={g} label={g}>{tables.filter(t => t.group === g).map(t => <option key={t.id} value={t.id}>{t.title}</option>)}</optgroup>)}
        </select>
      </div>

      {!current && !q && GROUP_ORDER.map(g => <section key={g} className="code-group" aria-label={g}>
        <h4>{g}</h4>
        <div className="code-cards">{tables.filter(t => t.group === g).map(t => <button type="button" key={t.id} onClick={() => pick(t.id)}>
          <strong>{t.title}</strong><span>{t.what}</span><em>{t.data.length.toLocaleString()} codes</em>
        </button>)}</div>
      </section>)}

      {!current && q && <>
        <p className="cth-status" role="status">{hits.length ? `Found in ${hits.length} ${hits.length === 1 ? 'table' : 'tables'}` : 'No code or meaning matches that.'}</p>
        {hits.map(({ t, rows }) => <section key={t.id} className="cth-card" aria-label={t.title}>
          <h4><button type="button" className="code-link" onClick={() => pick(t.id)}>{t.title}</button> <span>{rows.length} {rows.length === 1 ? 'match' : 'matches'}</span></h4>
          <p className="cth-hint">{t.what}</p>
          <Rows rows={rows} limit={8} />
          {rows.length > 8 && <button type="button" className="code-more" onClick={() => pick(t.id)}>See all {rows.length} matches in {t.title}</button>}
        </section>)}
      </>}

      {current && <section className="cth-card" aria-label={current.title}>
        <h4>{current.title} <span>{shown.length.toLocaleString()} {q ? 'matches' : 'codes'}</span></h4>
        <p className="cth-hint">{current.what}</p>
        <p className="cth-cite">Source: {cite(current, C, I, R) || 'Supply Quick Reference Data workbook'}</p>
        <Rows rows={shown} limit={limit} />
        {shown.length > limit && <button type="button" className="code-more" onClick={() => setLimit(l => l + PAGE)}>Show {Math.min(PAGE, shown.length - limit)} more</button>}
        <button type="button" className="code-more" onClick={() => pick('all')}>Back to all tables</button>
      </section>}

      <p className="cth-foot">Code tables: {C.source}, which cites AFH 23-123, DLM 4000.25, DoD 4100.39-M and the other references named on each table; receiving tables: {R.source}. AFH 23-123 Volume 2 is now the ILS-S User's Manual, Appendices 12-15, with the same paragraph and table numbers. A job aid, not an authoritative source: check anything you act on in the current publications.</p>
    </div>
  );
}

export default CodeLookup;
