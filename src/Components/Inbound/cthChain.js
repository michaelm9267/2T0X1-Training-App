/* Processing chains on a CTH: starting from one line, finds every line that belongs to the same chain of processing
   and tells its story in plain English. One action in ILS-S often posts several lines at once (a receipt that is
   released straight to a waiting customer posts REC, then DOR, on back-to-back transaction serial numbers), and a
   chain can cross documents (a requisition that names the customer back order it fills, a turn-in and the shipment
   that carries the unit away under the same reference). */
import { days, fmtDate, fmtNsn, orderedUnder } from './cthLogic';
import { plainLine, who } from './cthPlain';

// Lines that only keep the item record up to date (price checks, bin locations, repair cycle data). They move no
// parts, and they post under the stock number or a customer document, so they would tie unrelated chains together.
const UPKEEP_TTPC = new Set(['4A', '4C', '4D', '4R', '6I', '6V']);
export const isUpkeep = r => /^Y/.test(r.doc) || UPKEEP_TTPC.has(r.ttpc);

// The "other" column, when it holds a document number or shipment reference (not a stock number, a unit price or a bin).
const refOf = r => {
  const s = (r.other || '').replace(/\s+/g, '');
  return /^[A-Z][A-Z0-9]{13}/.test(s) ? s.slice(0, 14) : '';
};
const day = r => r.ser.slice(0, 5);
const OUT = new Set(['1A', '3A', '3Q', '3S']);
const units = q => `${q} ${q === 1 ? 'unit' : 'units'}`;

/* Every line in the same chain as rows[start], oldest first, each with why it belongs (`why`) and which line led to it (`from`). */
export function chainFor(rows, start) {
  const s = rows[start];
  if (!s) return { upkeep: false, steps: [] };
  if (isUpkeep(s)) {
    const steps = rows.filter(r => r.doc === s.doc && isUpkeep(r)).sort((a, b) => a.ser.localeCompare(b.ser)).map(r => ({ r, why: r === s ? 'The line you picked' : 'Same document', from: null }));
    return { upkeep: true, steps };
  }
  const live = rows.filter(r => !isUpkeep(r));
  const byDoc = new Map(), byRef = new Map(), bySer = new Map();
  const add = (m, k, r) => { if (k) (m.get(k) || m.set(k, []).get(k)).push(r); };
  for (const r of live) {
    add(byDoc, r.doc, r);
    const ref = refOf(r);
    if (ref && ref !== r.doc) add(byRef, ref, r);
    bySer.set(+r.ser, r);
  }
  const seen = new Map([[s.i, { why: 'The line you picked', from: null }]]);
  const queue = [s];
  const link = (r, x, why) => { if (x && x !== r && !seen.has(x.i) && !isUpkeep(x)) { seen.set(x.i, { why, from: r.i }); queue.push(x); } };
  while (queue.length) {
    const r = queue.shift();
    for (const x of byDoc.get(r.doc) || []) link(r, x, `Same document as TR ${r.ser}`);
    if (r.confirms != null) link(r, rows[r.confirms], `Signs for TR ${rows[r.confirms].ser}`);
    if (r.confirmedBy != null) link(r, rows[r.confirmedBy], `Delivery confirmation for TR ${r.ser}`);
    const ref = refOf(r);
    if (ref && ref !== r.doc) {
      for (const x of byDoc.get(ref) || []) link(r, x, `TR ${r.ser} names this document (${ref})`);
      for (const x of byRef.get(ref) || []) link(r, x, `Shares reference ${ref} with TR ${r.ser}`);
    }
    for (const x of byRef.get(r.doc) || []) link(r, x, `Names document ${r.doc} (TR ${r.ser})`);
    // Back-to-back serial numbers on the same day are one run of processing. Two lines of the same kind on different
    // documents (a batch of requisitions) are separate actions, not one chain. Delivery confirmations post on their own.
    if (r.tric !== '1SI') for (const d of [-2, -1, 1, 2]) {
      const x = bySer.get(+r.ser + d);
      if (x && day(x) === day(r) && x.tric !== '1SI' && (x.doc === r.doc || x.tric !== r.tric))
        link(r, x, d > 0 ? `Posted right after TR ${r.ser} in the same run` : `Posted right before TR ${r.ser} in the same run`);
    }
  }
  const steps = [...seen.entries()].map(([i, v]) => ({ r: rows[i], ...v })).sort((a, b) => a.r.ser.localeCompare(b.r.ser));
  return { upkeep: false, steps };
}

/* A short plain-English story of a chain: what started it, what came in and went out, and what is still open. */
export function chainStory(C, chain, rows, item) {
  const lines = chain.steps.map(x => x.r);
  if (!lines.length) return [];
  const first = lines[0], last = lines[lines.length - 1];
  const span = first.date && last.date ? (first.date.getTime() === last.date.getTime() ? `on ${fmtDate(first.date)}` : `from ${fmtDate(first.date)} to ${fmtDate(last.date)}`) : '';
  if (chain.upkeep) {
    const kinds = [...new Set(lines.map(r => r.tric))].join(', ');
    return [`This is record upkeep, not a part moving: ${lines.length} ${lines.length === 1 ? 'line' : 'lines'} (${kinds}) under document ${first.doc} ${span}.`,
      'Lines like these check or change the item record (price, unit of issue, bin location, repair cycle data). No parts moved, so they are not part of any receipt or issue chain.'];
  }
  const out = [];
  const docs = [...new Set(lines.map(r => r.doc))];
  out.push(`${lines.length} ${lines.length === 1 ? 'transaction' : 'transactions'} ${span}, across ${docs.length} ${docs.length === 1 ? 'document' : 'documents'}.`);
  out.push(`It started with TR ${first.ser}: ${plainLine(C, first, rows)}`);

  const orders = lines.filter(r => r.ttpc === '1V');
  for (const o of orders) {
    const rec = lines.find(r => r.doc === o.doc && r.ttpc === '1B' && r.tric === 'REC');
    if (rec && o.date && rec.date) out.push(`The order on document ${o.doc} took ${days(o.date, rec.date)} days to arrive (ordered ${fmtDate(o.date)}, received ${fmtDate(rec.date)}).`);
  }
  const under = new Map();
  for (const r of lines) { const n = orderedUnder(r.other, item); if (n) (under.get(n) || under.set(n, new Set()).get(n)).add(r.doc); }
  for (const [n, d] of under) out.push(`${d.size === 1 ? 'Document' : 'Documents'} ${[...d].join(' and ')} ${d.size === 1 ? 'was' : 'were'} ordered under NSN ${fmtNsn(n)}, but processed under NSN ${fmtNsn(item.nsn)}, the stock number this CTH is for.`);

  const ins = lines.filter(r => r.ttpc === '1B'), outs = lines.filter(r => OUT.has(r.ttpc));
  if (ins.length || outs.length) {
    const inQty = ins.reduce((n, r) => n + r.qty, 0), outQty = outs.reduce((n, r) => n + r.qty, 0);
    const to = [...new Set(outs.map(r => r.ttpc === '3S' ? 'depot repair' : /^A2/.test(r.tric) ? 'another base or depot' : who(r.doc)))];
    out.push(`In all, ${units(inQty)} came in and ${units(outQty)} went out${to.length ? ` (to ${to.join('; ')})` : ''}.`);
  }
  for (const x of chain.steps) {
    const from = x.from != null ? rows[x.from] : null;
    if (from && from.ttpc === '1B' && OUT.has(x.r.ttpc) && /in the same run/.test(x.why))
      out.push(`TR ${from.ser} (${from.tric}) led straight into TR ${x.r.ser} (${x.r.tric}): the parts went out in the same action they came in, so they never sat on the shelf.`);
  }

  const open = [];
  for (const o of orders) if (!lines.some(r => r.doc === o.doc && r.ser > o.ser && ['1U', '1S'].includes(r.ttpc))) open.push(`${units(o.qty)} still due in on order ${o.doc}`);
  for (const b of lines.filter(r => r.ttpc === '2D')) if (!lines.some(r => r.doc === b.doc && r.ser > b.ser && r.ttpc === '2C')) open.push(`${who(b.doc)} is still waiting on a back order of ${units(b.qty)}`);
  for (const d of lines.filter(r => r.ttpc === '2P')) if (!lines.some(r => r.doc === d.doc && r.ser > d.ser && r.ttpc === '2O')) open.push(`${who(d.doc)} still owes supply the unserviceable unit (DIFM) for ${units(d.qty)}`);
  for (const r of lines.filter(x => x.tric === 'DOR' && x.ttpc === '1A' && x.confirmedBy == null)) open.push(`the due-out release TR ${r.ser} has no delivery confirmation (1SI) on this CTH`);
  out.push(open.length ? `Still open: ${open.join('; ')}.` : 'Nothing in this chain is still open.');
  return out;
}
