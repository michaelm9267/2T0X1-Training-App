/* CTH (consolidated transaction history) decoder: reads an ILS-S "NSN CTH Stock Number Inquiry" pasted as text,
   decodes each line with the code tables in cthCodes.json (built by scripts/build_cth_codes.py from the Supply
   Quick Reference Data workbook), and summarizes receipts and usage. Everything runs in the browser. */
import { modernCite } from './sources';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/* YYDDD (ordinal date) to a local Date, or null. */
export function julian5(s) {
  if (!/^\d{5}$/.test(s || '')) return null;
  const y = 2000 + +s.slice(0, 2), d = +s.slice(2);
  if (d < 1 || d > (y % 4 === 0 ? 366 : 365)) return null;
  return new Date(y, 0, d);
}
/* YDDD from a document number: the latest year ending in Y that is not after the reference date. */
export function julian4(s, ref) {
  if (!/^\d{4}$/.test(s || '') || !ref) return null;
  const digit = +s[0], ry = ref.getFullYear();
  const y = ry - ((ry % 10 - digit + 10) % 10);
  const d = +s.slice(1);
  if (d < 1 || d > (y % 4 === 0 ? 366 : 365)) return null;
  return new Date(y, 0, d);
}
export const fmtDate = d => d ? `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : '';
export const days = (a, b) => Math.round((b - a) / 86400000);
export const fiscalYear = d => d.getMonth() >= 9 ? d.getFullYear() + 1 : d.getFullYear();
export const fmtNsn = n => /^\d{13}$/.test(n) ? `${n.slice(0, 4)}-${n.slice(4, 6)}-${n.slice(6, 9)}-${n.slice(9)}` : n;

const ROW = /^(.+?)\s+(\d{3})\s+([0-9][0-9A-Z])\s+([0-9A-Z]{3})\s+(\d{6})\s+(\d{6})(?:\s+(\d{5}))?\s+(\d{10})$/;
const HEADER = /^(\d{13})([A-Z0-9]{2})?\s+(.*)$/;
const NOISE = /^(PAGING|CURRENT ITEM-RECORD|TRANSACTION HISTORY|STOCK NUMBER|DOCUMENT NBR|THE TTPC DEFINITIONS)|F10=|^-+$/i;
const SERIAL = /^\d{10}$/;
const DOC_LINE = /^[A-Z0-9][A-Z0-9 ]{3,14}$/;

/* Some copies of the CTH screen put every field on its own line. A record always ends with the 10-digit serial,
   so the lines collected since the last record are read back from the end: [DOLT], balance, quantity, TRIC, TTPC
   and FIA, which leaves the document number and, when present, the "other" column (requested SN, UI and price,
   related document) in front. Returns null when the lines do not fit, and the lines left over in front. */
function stackedRow(lines, ser) {
  let k = lines.length;
  const take = re => (k > 0 && re.test(lines[k - 1]) ? lines[--k] : null);
  const dolt = take(/^\d{5}$/) || '';
  const bal = take(/^\d{6}$/), qty = take(/^\d{6}$/), tric = take(/^[0-9A-Z]{3}$/), ttpc = take(/^[0-9][0-9A-Z]$/), fia = take(/^\d{3}$/);
  if (!bal || !qty || !tric || !ttpc || !fia || k === 0) return null;
  let start = k - 1;
  if (k >= 2 && DOC_LINE.test(lines[k - 2])) start = k - 2;
  else if (!DOC_LINE.test(lines[k - 1])) return null;
  const [doc, other = ''] = lines.slice(start, k);
  return {row: {doc, other, fia, ttpc, tric, qty: +qty, bal, dolt, ser, date: julian5(ser.slice(0, 5))}, left: lines.slice(0, start)};
}

function splitHead(head) {
  if (head.length <= 14) return [head.trim(), ''];
  if (head[13] === ' ' || head[14] === ' ') return [head.slice(0, 14).trim(), head.slice(14).trim()];
  const [doc, ...rest] = head.split(/\s+/);
  return [doc, rest.join(' ')];
}

function parseItem(line) {
  const m = line.match(HEADER); if (!m) return null;
  const item = {nsn: m[1], mmac: m[2] || '', raw: line};
  const t = m[3].split(/\s+/); let i = 0;
  if (/^\d{2}$/.test(t[i])) item.sd = t[i++];
  if (/^[A-Z]{2}$/.test(t[i])) item.ui = t[i++];
  const pre = [];
  while (i < t.length && !/^\d{5}$/.test(t[i])) pre.push(t[i++]);
  if (pre.length === 1) item.ta = pre[0]; else if (pre.length >= 2) { item.isg = pre[0]; item.ta = pre[1]; }
  if (/^\d{5}$/.test(t[i])) item.doli = t[i++];
  if (/^\d{5}$/.test(t[i])) item.dolt = t[i++];
  if (/^(X[BDF][123]|N[DF])$/.test(t[i])) item.erc = t[i++];
  if (/^[A-Z0-9]$/.test(t[i]) && /^[A-Z0-9]{3}$/.test(t[i + 1] || '')) item.fz = t[i++];
  if (/^[A-Z0-9]{3}$/.test(t[i]) && /^[A-Z0-9]$/.test(t[i + 1] || '')) item.rid = t[i++];
  if (/^[A-Z0-9]$/.test(t[i])) item.cic = t[i++];
  item.nomen = t.slice(i).join(' ');
  return item;
}

export function parseCth(text) {
  const out = {asOf: null, item: null, rows: [], skipped: []};
  const lines = String(text || '').replace(/\r/g, '').split('\n');
  let pending = [];   // lines waiting for a serial number, for the one-field-per-line layout
  const flush = (left = pending) => { out.skipped.push(...left); pending = []; };
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '');
    const s = line.trim();
    if (!s) continue;
    const ao = s.match(/as of:\s*(\d{1,2})\/([A-Z]{3})\/(\d{4})/i);
    if (ao) out.asOf = new Date(+ao[3], MONTHS.indexOf(ao[2].toUpperCase()), +ao[1]);
    const m = s.match(ROW);
    if (m) {
      flush();
      const [doc, other] = splitHead(m[1]);
      out.rows.push({i: out.rows.length, doc, other, fia: m[2], ttpc: m[3], tric: m[4], qty: +m[5], bal: m[6], dolt: m[7] || '', ser: m[8], date: julian5(m[8].slice(0, 5))});
      continue;
    }
    if (!out.item && HEADER.test(s) && !out.rows.length) { out.item = parseItem(s); continue; }
    if (SERIAL.test(s)) {
      const hit = stackedRow(pending, s);
      if (hit) { flush(hit.left); out.rows.push({i: out.rows.length, ...hit.row}); }
      else flush([...pending, s]);
      continue;
    }
    if (!NOISE.test(s) && !ao) pending.push(s);
  }
  flush();
  // 1SI (delivery confirmation) lines carry the last six digits of the transaction they confirm in the balance column.
  for (const r of out.rows) {
    if (r.tric !== '1SI') continue;
    const hits = out.rows.filter(x => x !== r && x.ser.endsWith(r.bal));
    const link = hits.find(x => x.doc === r.doc) || hits[0];
    if (link) { r.confirms = link.i; link.confirmedBy = r.i; }
  }
  return out;
}

/* ---------- code lookups ---------- */
export function tricInfo(C, code) {
  return (C.tric[code] || []).map(([title, ref, io]) => [title, modernCite(ref), io]);
}
export const tricTitle = (C, code) => [...new Set(tricInfo(C, code).map(t => t[0]))].join(' / ');
export const ttpcInfo = (C, code) => C.ttpc[code] || null;
export function orgInfo(C, n) {
  const hits = C.org.filter(([lo, hi]) => lo <= n && n <= hi).sort((a, b) => (a[1] - a[0]) - (b[1] - b[0]));
  return hits[0] ? hits[0][2] : '';
}

/* AFH 23-123 Vol 1: Table 2.42 (Air Force service codes) and para 2.3.2.372 (type stock record account codes). */
const SERVICE = {E: 'Air Force', F: 'Air Force', J: 'Air Force'};
const TYPE_ACCOUNT = {B: 'LRS / Materiel Management stock record account', E: 'Equipment account'};
const AFH = 'AFH 23-123 Vol 1';

/* Splits a document number into its parts, following the layouts in AFH 23-123 Vol 1, para 2.6 (Tables 2.99-2.104). */
export function decodeDoc(C, doc, ref) {
  let m = doc.match(/^Y(\d{13})$/);
  if (m) return {kind: 'File maintenance: item record', cite: `${AFH}, Table 2.103`, parts: [
    {label: 'Activity code', value: 'Y', note: (C.activity || {}).Y || 'File maintenance'},
    {label: 'Stock number', value: fmtNsn(m[1]), note: C.fsc[m[1].slice(0, 4)] ? `FSC ${m[1].slice(0, 4)}: ${C.fsc[m[1].slice(0, 4)]}` : ''}],
    note: 'Y followed by the 13-character stock number: a change to the item record itself (unit price, unit of issue, special level), not a customer or requisition document.'};
  m = doc.match(/^Y\s*(BB)?\s*(\S+)$/);
  if (m && doc.length < 14) return {kind: 'File maintenance: warehouse location', cite: `${AFH}, Table 2.102`, parts: [
    {label: 'Activity code', value: 'Y', note: (C.activity || {}).Y || 'File maintenance'}, {label: 'Location', value: m[2]}],
    note: 'Y followed by a warehouse location rather than a requisition document.'};
  m = doc.match(/^([A-Z0-9]{6})(\d{4})([A-Z0-9]{4})$/);
  if (!m) return {kind: 'Document', parts: [{label: 'Document', value: doc}], note: 'This does not follow the 14-position document number layout.'};
  const [, head, dt, serial] = m;
  const date = julian4(dt, ref);
  const parts = [];
  let kind = 'Document number', note = '', cite = '';
  const os = head.match(/^([A-Z])(\d{3})([A-Z0-9]{2})$/);
  if (os) {
    const act = (C.activity || {})[os[1]], shop = C.shop[os[3]];
    kind = 'Base customer document'; cite = `${AFH}, Tables 2.99-2.101`;
    parts.push({label: 'Activity code', value: os[1], note: act ? `${act} (Table 2.4)` : 'Not in Table 2.4'});
    parts.push({label: 'Organization code', value: os[2], note: [orgInfo(C, +os[2]), '(Table 2.53)'].filter(Boolean).join(' ')});
    parts.push({label: 'Shop code', value: os[3], note: shop ? `Suggested meaning: ${shop}. Each organization assigns its own shop codes (para 2.14.1), so check your local list.` : 'Not in the suggested list; each organization assigns its own shop codes (para 2.14.1).'});
  } else if (/^[A-Z]{2}[A-Z0-9]{4}$/.test(head)) {
    kind = 'Requisition document (DODAAC)'; cite = `${AFH}, Table 2.104`;
    const svc = SERVICE[head[0]], ta = TYPE_ACCOUNT[head[1]];
    parts.push({label: 'DODAAC / SRAN', value: head, note: 'The account the document belongs to (para 2.3.2.105, 2.3.2.323)'});
    parts.push({label: 'Service code', value: head[0], note: svc ? `${svc} (Table 2.42)` : 'Not an Air Force service code (Table 2.42)'});
    if (svc) parts.push({label: 'Type account', value: head[1], note: ta ? `${ta} (para 2.3.2.372)` : 'See para 2.3.2.372'});
  } else parts.push({label: 'Positions 1-6', value: head});
  parts.push({label: 'Date (YDDD)', value: dt, note: date ? `${fmtDate(date)}. One year digit, so the decade is read as the latest one that fits (para 2.3.2.222).` : 'Not a date; the number was assigned internally.'});
  parts.push({label: 'Serial number', value: serial});
  return {kind, cite, parts, date, note};
}

/* The stock number in the "Requested SN" column when it differs from the CTH's own: the requisition was ordered under
   that NSN but processed under the one the CTH is for. Empty when the column holds anything else or the same NSN. */
export function orderedUnder(other, item) {
  const m = (other || '').match(/^(\d{13})([A-Z0-9]{2})?$/);
  return m && item && m[1] !== item.nsn ? m[1] : '';
}

/* What the "Requested SN" column holds on this line. */
export function decodeOther(C, other, item) {
  if (!other) return null;
  let m = other.match(/^(\d{13})([A-Z0-9]{2})?$/);
  if (m) {
    const value = `${fmtNsn(m[1])}${m[2] ? ' ' + m[2] : ''}`;
    if (orderedUnder(other, item)) return {label: 'Ordered under stock number', value,
      note: `The requisition was ordered under ${fmtNsn(m[1])}, but it was processed under ${fmtNsn(item.nsn)}, the stock number this CTH is for.`};
    return {label: 'Requested stock number', value, note: item ? 'The same stock number this CTH is for.' : ''};
  }
  m = other.match(/^([A-Z]{2})\s+(\d{10})$/);
  if (m) return {label: 'Unit of issue and unit price', value: `${m[1]} ${m[2]}`, note: 'Shown as recorded; the price field carries implied decimals.'};
  if (/^[A-Z0-9]{14}$/.test(other)) return {label: 'Related document', value: other, note: 'On a due-in, this is usually the customer document (due-out) the requisition fills.'};
  return {label: 'Related reference', value: other};
}

/* Meaning of the TRIC on a line. The TRIC table is the source; when a code is missing, the TTPC phrase stands in. */
export function lineMeaning(C, r) {
  const t = tricTitle(C, r.tric), p = ttpcInfo(C, r.ttpc);
  if (t) return {title: t, fromTtpc: false};
  return {title: p ? p[1] : 'Not in the TRIC table', fromTtpc: !!p};
}

/* ---------- analysis ---------- */
const INCREASE = new Set(['1B']);
const DECREASE = new Set(['1A', '3A', '3Q']);

export function analyze(C, cth) {
  const rows = cth.rows;
  const dated = rows.filter(r => r.date);
  const first = dated.length ? dated.reduce((a, b) => (a.date < b.date ? a : b)).date : null;
  const last = dated.length ? dated.reduce((a, b) => (a.date > b.date ? a : b)).date : null;
  const itemRows = rows.filter(r => INCREASE.has(r.ttpc) || DECREASE.has(r.ttpc));
  const balance = itemRows.length ? +itemRows[0].bal : null;
  const tally = set => { const by = {}; for (const r of rows.filter(x => set.has(x.ttpc))) { const b = by[r.tric] = by[r.tric] || {tric: r.tric, n: 0, qty: 0}; b.n++; b.qty += r.qty; } return Object.values(by).sort((a, b) => b.qty - a.qty); };
  const ins = tally(INCREASE), outs = tally(DECREASE);

  // Receipts: each REC that increased the item record, with its document date, due-in and delivery confirmation.
  const receipts = rows.filter(r => r.tric === 'REC' && r.ttpc === '1B').map(r => {
    const docDate = decodeDoc(C, r.doc, r.date).date || null;
    const dueIn = rows.find(x => x.doc === r.doc && x.ttpc === '1V');
    const conf = r.confirmedBy != null ? rows[r.confirmedBy] : null;
    const forDoc = dueIn && /^[A-Z0-9]{14}$/.test(dueIn.other) && !/^\d{13}/.test(dueIn.other) ? dueIn.other : '';
    return {row: r, doc: r.doc, qty: r.qty, docDate, forDoc, dueIn: dueIn ? dueIn.date : null, received: r.date, confirmed: conf ? conf.date : null,
      days: docDate && r.date ? days(docDate, r.date) : null};
  });
  const timed = receipts.filter(x => x.days != null && x.days >= 0);
  const avgDays = timed.length ? Math.round(timed.reduce((s, x) => s + x.days, 0) / timed.length) : null;

  const fy = {};
  for (const r of rows) {
    if (!r.date || !(INCREASE.has(r.ttpc) || DECREASE.has(r.ttpc))) continue;
    const y = fy[fiscalYear(r.date)] = fy[fiscalYear(r.date)] || {fy: fiscalYear(r.date), inN: 0, inQty: 0, outN: 0, outQty: 0};
    if (INCREASE.has(r.ttpc)) { y.inN++; y.inQty += r.qty; } else { y.outN++; y.outQty += r.qty; }
  }
  const unknown = [...new Set(rows.filter(r => !C.tric[r.tric]).map(r => r.tric))];
  return {first, last, balance, ins, outs, receipts, avgDays, years: Object.values(fy).sort((a, b) => b.fy - a.fy), unknown};
}

/* Groups a line into a filter bucket. */
export function bucket(r) {
  if (r.tric === 'REC' || r.ttpc === '1B') return 'in';
  if (DECREASE.has(r.ttpc) || r.tric === 'ISU' || r.tric === 'DOR') return 'out';
  if (r.tric === '1SI') return 'conf';
  if (/^[12][STUVCDE]$/.test(r.ttpc)) return 'due';
  return 'other';
}

/* Explains the current item-record line at the top of the inquiry. */
export function decodeItem(C, item, ref) {
  if (!item) return [];
  const out = [];
  const n = item.nsn, fsc = n.slice(0, 4);
  out.push({label: 'Stock number', value: fmtNsn(n), note: 'FSC (positions 1-4) + NIIN (5-13). AFH 23-123 Vol 1, para 2.3.2.203.'});
  out.push({label: 'Federal supply class', value: fsc, note: C.fsc[fsc] || 'Not in the FSC list'});
  out.push({label: 'NATO country code', value: n.slice(4, 6), note: /^0[01]$/.test(n.slice(4, 6)) ? 'United States (Table 2.52)' : 'Positions 5-6 of the NSN (Table 2.52)'});
  if (item.mmac) out.push({label: 'MMAC', value: item.mmac, note: 'Material management aggregation code (positions 14-15, para 2.3.2.205)'});
  if (item.sd) out.push({label: 'SD (stock disposition)', value: item.sd, note: item.sd === '01' ? 'Operation assets (Table 2.72)' : 'See Table 2.72'});
  if (item.ui) out.push({label: 'Unit of issue', value: item.ui});
  if (item.isg) out.push({label: 'ISG', value: item.isg, note: 'Interchangeable and substitute group'});
  if (item.ta) out.push({label: 'TA', value: item.ta, note: 'Type account code on the item record'});
  if (item.doli) { const d = julian5(item.doli); out.push({label: 'DOLI', value: item.doli, note: d ? `Date of last inventory: ${fmtDate(d)} (para 2.3.2.91)` : 'Date of last inventory (para 2.3.2.91)'}); }
  if (item.dolt) { const d = julian5(item.dolt); out.push({label: 'DOLT', value: item.dolt, note: d ? `Date of last transaction: ${fmtDate(d)} (para 2.3.2.92)` : 'Date of last transaction (para 2.3.2.92)'}); }
  if (item.erc) {
    const e = C.errcd[item.erc];
    const note = e ? `${item.erc[0] === 'X' ? 'Expendable' : 'Nonexpendable'} (${e[5].toLowerCase()}), ERRC designator ${e[0]}. Authorized repair level: user ${e[2]}, field ${e[3]}, depot ${e[4]} (Table 2.105, para 2.7.2).` : 'See Table 2.105';
    out.push({label: 'ERRCD', value: item.erc, note});
  }
  if (item.fz) out.push({label: 'Freeze code', value: item.fz, note: C.freeze[item.fz] || 'See AFMAN 23-122 para 8.2.7.3'});
  if (item.rid) out.push({label: 'RID', value: item.rid, note: 'Routing identifier of the source of supply'});
  if (item.cic) out.push({label: 'CIIC', value: item.cic, note: (C.ciic[item.cic] || ['Not in the CIIC table'])[0] + ' (para 2.3.2.64)'});
  if (item.nomen) out.push({label: 'Nomenclature', value: item.nomen});
  return out;
}
