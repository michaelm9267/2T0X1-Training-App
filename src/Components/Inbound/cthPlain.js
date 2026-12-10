/* Plain-English wording for the CTH decoder: who a document belongs to, what each line did, and a short story of the whole history.
   The codes and their official meanings stay in cthLogic.js; this file only puts them in everyday words. */
import { days, fmtDate, fmtNsn, julian4, orderedUnder, ttpcInfo } from './cthLogic';

// Activity codes (AFH 23-123 Vol 1, Table 2.4) said as "who asked".
const WHO = {
  A: 'a special-level stock account', B: 'a bench stock', C: 'contract maintenance', D: 'a SPRAM account', E: 'the equipment manager',
  J: 'a maintenance shop', K: 'the base service store', L: 'a bulk issue point', M: 'a mission support kit', P: 'an equipment account',
  R: 'a routine maintenance shop', S: 'a supply point', U: 'a readiness spares kit', W: 'war reserve materiel', X: 'a maintenance shop on a rush order',
  Y: 'supply (record upkeep)', Z: 'supply (internal)',
};

const UI = { EA: 'one at a time (EA, each)', BX: 'the box (BX)', PG: 'the package (PG)', PR: 'the pair (PR)', SE: 'the set (SE)', KT: 'the kit (KT)', RO: 'the roll (RO)', FT: 'the foot (FT)', GL: 'the gallon (GL)', CN: 'the can (CN)', HD: 'the hundred (HD)', BT: 'the bottle (BT)', TU: 'the tube (TU)', SH: 'the sheet (SH)', LB: 'the pound (LB)' };
const units = q => `${q} ${q === 1 ? 'unit' : 'units'}`;
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const isCustomerDoc = d => /^[A-Z]\d{3}[A-Z0-9]{2}\d{4}[A-Z0-9]{4}$/.test(d || '');

/* Who a document number belongs to, in words. */
export function who(doc) {
  const m = (doc || '').match(/^([A-Z])(\d{3})([A-Z0-9]{2})\d{4}[A-Z0-9]{4}$/);
  if (m) return `${WHO[m[1]] || 'a customer'} (org ${m[2]}, shop ${m[3]})`;
  if (/^[A-Z]{2}[A-Z0-9]{4}\d{4}[A-Z0-9]{4}$/.test(doc || '')) return `the account with address code ${doc.slice(0, 6)}`;
  return 'a customer';
}

/* One sentence saying what a CTH line did. */
export function plainLine(C, r, rows = []) {
  const n = units(r.qty), shelf = ` ${+r.bal} left on the shelf.`;
  const forWhom = isCustomerDoc(r.doc) ? who(r.doc) : 'a customer';
  switch (r.ttpc) {
    case '1B':
      if (r.tric === 'REC') return `${cap(n)} arrived and went into stock.${shelf}`;
      if (r.tric === 'TIN') return `${cap(forWhom)} turned in ${n}.${shelf}`;
      return `${cap(n)} added to stock.${shelf}`;
    case '1A':
      if (r.tric === 'ISU') return `Issued ${n} to ${forWhom}.${shelf}`;
      if (r.tric === 'DOR') return `Sent ${n} to ${forWhom} to fill their back order.${shelf}`;
      if (r.tric === 'A2A') return `Shipped ${n} to another base or depot on a redistribution order.${shelf}`;
      if (r.tric === 'A21') return `Shipped ${n} to an overseas base or depot on a redistribution order.${shelf}`;
      if (r.tric === 'MSI') return `Issued ${n} to ${forWhom}.${shelf}`;
      return `Took ${n} out of stock.${shelf}`;
    case '3Q': return `Issued ${n} to ${forWhom} while the system was down; it was posted afterward.${shelf}`;
    case '3S': return `Shipped ${n} off base for depot repair (NRTS: not repairable this station).`;
    case '2P': return `Opened a DIFM record for ${n}: ${forWhom} now owes supply the broken unit back (due in from maintenance).`;
    case '2O': return `Closed a DIFM record for ${n}: the broken unit came back to supply, or the record was cleared.`;
    case '5O': case '5P': return 'The priority and delivery data (UMMIPS) on the order was changed. No parts moved.';
    case '4W': return 'Noted that the base does not keep this item on the shelf (zero requisitioning objective), so it has to be ordered for the customer.';
    case '3A': return r.tric === 'TRM' ? `Sent ${n} to disposal (DLA Disposition Services).${shelf}` : `Transferred ${n} out of stock.${shelf}`;
    case '1V': {
      const forDoc = isCustomerDoc(r.other) ? ` It is for ${who(r.other)}, who is waiting on it (back order ${r.other}).` : '';
      return `Ordered ${n} from the supply source. The parts are now "due in" (on the way).${forDoc}`;
    }
    case '1U': return rows.some(x => x.doc === r.doc && x.ttpc === '1B' && x.tric === 'REC')
      ? `Closed the order for ${n}: it is no longer due in because it arrived.` : `Closed the order for ${n}: it is no longer due in.`;
    case '1S': return `Lowered the amount still due in by ${n}.`;
    case '2D': return `${cap(forWhom)} asked for ${n} but the shelf could not cover it, so it was back-ordered (a "due-out").`;
    case '2C': return r.tric === 'DOR' ? `Closed the back order for ${forWhom}: ${n}, because the parts were sent.` : `Closed or lowered the back order for ${forWhom} by ${n}.`;
    case '4Y': {
      const link = r.confirms != null ? rows[r.confirms] : null;
      return link ? `Delivery was signed for electronically. This confirms the ${plainKind(link)} on ${fmtDate(link.date)}.` : 'Delivery was signed for electronically.';
    }
    case '9X': return `The quantity received for ${n} did not match the quantity shipped (an overage or shortage). ILS-S treats this as a discrepant receipt and builds a supply discrepancy report (SDR) record for review.`;
    case '8A': return `A claims receivable or claims payable record was added for ${n}. This usually follows a discrepant receipt (short, damaged, wrong item, duplicate or unserviceable), which ILS-S flags for an SDR.`;
    case '4A': return 'The price or unit of issue on the item record was checked or updated. No parts moved.';
    case '4C': return `The computed stock level (how many the base should keep on hand) was set to ${r.qty}. No parts moved.`;
    case '4D': return `A special stock level was added or changed (${r.qty}). No parts moved.`;
    case '6I': return `The warehouse bin location was changed${r.other ? ` to ${r.other.split(/\s+/).pop()}` : ''}. No parts moved.`;
    case '5U': return 'Shipping details were recorded for an outgoing shipment.';
    case '2J': case '2L': return `${cap(n)} were added to a readiness spares kit (RSP).`;
    case '2K': return `${cap(n)} were removed from a readiness spares kit (RSP).`;
    case '6V': return 'Readiness or war reserve kit details were changed. No parts moved.';
    case '1C': return `${cap(n)} were taken off a supply point.`;
    case '1D': return `${cap(n)} were added to a supply point.`;
    default: {
      const p = ttpcInfo(C, r.ttpc);
      return p ? `Record update: ${p[1].charAt(0).toLowerCase()}${p[1].slice(1)}.` : 'Record update.';
    }
  }
}

function plainKind(r) {
  if (r.tric === 'REC') return `receipt of ${units(r.qty)}`;
  if (r.tric === 'ISU' || r.tric === 'DOR') return `issue of ${units(r.qty)}`;
  return `${r.tric} line`;
}

/* A short story of the whole history, as a list of sentences. */
export function plainSummary(C, cth, a, asOf) {
  if (!a) return [];
  const out = [];
  const it = cth.item;
  if (it) {
    const e = it.erc && C.errcd[it.erc];
    const kind = e ? (it.erc[0] === 'X' ? 'an expendable item (used up and replaced, not repaired by the base)' : 'a nonexpendable item (tracked and repaired, not thrown away)') : 'an item';
    const cls = C.fsc[it.nsn.slice(0, 4)];
    out.push(`${it.nomen || 'This item'} (${fmtNsn(it.nsn)}) is ${kind}${cls ? ` in the "${cls}" supply class` : ''}${it.ui ? `, issued ${UI[it.ui] ? (it.ui === 'EA' ? UI.EA : `by ${UI[it.ui]}`) : `in units of ${it.ui}`}` : ''}.`);
  }
  const under = new Map();
  for (const r of cth.rows) { const n = orderedUnder(r.other, it); if (n) (under.get(n) || under.set(n, new Set()).get(n)).add(r.doc); }
  for (const [n, d] of under) out.push(`${d.size} ${d.size === 1 ? 'document was' : 'documents were'} ordered under NSN ${fmtNsn(n)} but processed under this CTH's NSN, ${fmtNsn(it.nsn)}: ${[...d].join(', ')}.`);
  if (a.first) out.push(`The history runs from ${fmtDate(a.first)} to ${fmtDate(a.last)}: ${cth.rows.length} lines in all.`);
  const lastMove = cth.rows.find(r => ['1A', '1B', '3A', '3Q'].includes(r.ttpc));
  if (a.balance != null) out.push(`After the last stock change${lastMove && lastMove.date ? ` (${fmtDate(lastMove.date)})` : ''}, ${a.balance} ${a.balance === 1 ? 'was' : 'were'} on the shelf.`);
  const inQty = a.ins.reduce((s, x) => s + x.qty, 0), outQty = a.outs.reduce((s, x) => s + x.qty, 0);
  const outN = a.outs.reduce((s, x) => s + x.n, 0), tin = a.ins.find(x => x.tric === 'TIN');
  out.push(`Over that time, ${a.receipts.length} ${a.receipts.length === 1 ? 'order' : 'orders'} arrived${tin ? ` and customers turned parts in ${tin.n} ${tin.n === 1 ? 'time' : 'times'}` : ''} (${units(inQty)} in), and ${units(outQty)} went out on ${outN} ${outN === 1 ? 'issue or shipment' : 'issues and shipments'}.`);
  if (asOf) {
    const since = new Date(asOf); since.setFullYear(since.getFullYear() - 1);
    const recent = cth.rows.filter(r => r.date && r.date > since && ['1A', '3Q'].includes(r.ttpc) && ['ISU', 'DOR'].includes(r.tric));
    out.push(recent.length ? `In the last 12 months, customers were issued ${units(recent.reduce((s, r) => s + r.qty, 0))} across ${recent.length} ${recent.length === 1 ? 'issue' : 'issues'}.` : 'Nothing was issued to customers in the last 12 months.');
  }
  const timed = a.receipts.filter(x => x.days != null && x.days >= 0);
  if (timed.length) {
    const d = timed.map(x => x.days);
    out.push(`Orders took ${a.avgDays} days on average to arrive after they were placed (fastest ${Math.min(...d)}, slowest ${Math.max(...d)}).`);
  }
  const open = openOrders(cth, asOf);
  if (open.length) out.push(`Still on the way: ${open.map(o => `${units(o.qty)} ordered ${fmtDate(o.date)}${o.forDoc ? ` for ${who(o.forDoc)}` : ''}`).join('; ')}.`);
  else out.push('No orders are still waiting to arrive.');
  const backs = openBackorders(cth);
  if (backs.length) out.push(`Customers still waiting (back orders): ${backs.map(b => `${units(b.qty)} for ${who(b.doc)} since ${fmtDate(b.date)}`).join('; ')}.`);
  const sdr = discrepancies(cth);
  if (sdr.length) out.push(`${sdr.length} ${sdr.length === 1 ? 'line shows' : 'lines show'} a receipt discrepancy (${[...new Set(sdr.map(r => r.ttpc))].join(', ')}), on ${sdr.map(r => fmtDate(r.date)).join(', ')}. ILS-S flags discrepant receipts for an SDR; check them on the ILS-S SDR list (DAFI 24-602V2, para A9.10 and Table A9.7).`);
  const unsigned = unconfirmedDors(cth);
  if (unsigned.length) out.push(`No electronic delivery confirmation (1SI) shows for ${unsigned.length === 1 ? 'this due-out release' : 'these due-out releases'}: ${unsigned.slice(0, 5).map(r => `${units(r.qty)} to ${who(r.doc)} on ${fmtDate(r.date)}`).join('; ')}${unsigned.length > 5 ? `, and ${unsigned.length - 5} more` : ''}. Property should not change hands until the customer signs in ILS-S and the 1SI posts to the CTH (DAFI 24-602V2, para A9.5.1.2).`);
  return out;
}

/* Lines that mean a discrepant receipt: TTPC 9X (over/short) or 8A (claims detail), per DAFI 24-602V2 Tables A9.6 and A9.7. */
export function discrepancies(cth) {
  return cth.rows.filter(r => r.ttpc === '9X' || r.ttpc === '8A');
}

/* Due-out releases that took stock off the shelf (TTPC 1A) with no 1SI line confirming them. */
export function unconfirmedDors(cth) {
  return cth.rows.filter(r => r.tric === 'DOR' && r.ttpc === '1A' && r.confirmedBy == null);
}

/* Orders (1V due-ins) with no line yet that closed or lowered them. */
export function openOrders(cth, asOf) {
  return cth.rows.filter(r => r.ttpc === '1V' && !cth.rows.some(x => x.doc === r.doc && x.i < r.i && ['1U', '1S'].includes(x.ttpc)))
    .map(r => ({ doc: r.doc, qty: r.qty, date: julian4(r.doc.slice(6, 10), r.date || asOf) || r.date, forDoc: isCustomerDoc(r.other) ? r.other : '', waited: r.date && asOf ? days(r.date, asOf) : null }));
}

/* Customer back orders (2D due-outs) with no line yet that closed them. */
export function openBackorders(cth) {
  return cth.rows.filter(r => r.ttpc === '2D' && !cth.rows.some(x => x.doc === r.doc && x.i < r.i && x.ttpc === '2C'))
    .map(r => ({ doc: r.doc, qty: r.qty, date: r.date }));
}

/* Words a new Airman will run into on a CTH. */
export const TERMS = [
  ['CTH', 'Consolidated Transaction History: every change supply has recorded against one stock number, newest first.'],
  ['Document number', 'The 14-character tracking number for a request. For a customer it reads: who asked (1 letter), their org (3 digits) and shop (2), the date (YDDD), then that day\'s serial. Orders sent off base start with the account\'s address code (DODAAC) instead.'],
  ['DODAAC', 'A six-character address code that identifies a military supply account. FB-something is an Air Force base account.'],
  ['Requisition', 'An order sent off base (for example to DLA) for more of the item.'],
  ['Due-in', 'Parts that have been ordered and are on the way.'],
  ['Due-out (back order)', 'A customer asked for parts the warehouse did not have. They get them when the order arrives.'],
  ['Receipt', 'Parts arriving and being put into stock.'],
  ['Issue', 'Parts handed out from the warehouse to a customer.'],
  ['Turn-in', 'Parts a customer gives back to supply.'],
  ['Delivery confirmation (1SI)', 'The electronic signature showing the parts were handed over or put away. For a due-out release, the customer signs in ILS-S and the 1SI must post to the CTH before custody passes (DAFI 24-602V2, para A9.5.1.2).'],
  ['Notice-to-Stock (I046)', 'The receipt notice that tells the warehouse to put the parts away. Items should leave Inbound Cargo the same duty day (DAFI 24-602V2, para 3.6.2).'],
  ['DOR (due-out release)', 'A receipt that went straight to a customer who was waiting on it, instead of to the shelf.'],
  ['SDR', 'Supply discrepancy report: filed when a receipt is short, over, damaged, the wrong item or otherwise not what was ordered. ILS-S builds the record automatically from 8A and 9X lines (DAFI 24-602V2, para A9.10).'],
  ['Stock level', 'How many the system says the base should keep on hand. A level change moves no parts.'],
  ['TRIC (DIC column)', 'A three-character code for the kind of transaction: REC = receipt, ISU = issue, A01 = requisition, and so on.'],
  ['TTPC (TT column)', 'A two-character code for what the line did to the records: 1B = stock went up, 1A = stock went down, 1V = order added.'],
  ['E-Bal', 'How many were on the shelf after that line.'],
  ['A-Qty', 'How many the line was for.'],
  ['FIA', 'An accounting code for the money side. 000 means no money changed hands on that line.'],
  ['YYDDD / YDDD date', 'Year plus day of the year. 26335 is day 335 of 2026, which is 1 Dec 2026. Document numbers use one year digit (6335).'],
  ['NSN', 'National stock number: 4-digit supply class + 9-digit item number. The 2 letters after it (MMAC) say who manages it.'],
];
