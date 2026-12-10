/* Shelf-life math, following the ILS-S User's Manual, Chapter 41 (Shelf Life), the shelf-life remaining check in
   Chapter 31 (Asset Management) and the receiving rules in DAFI 24-602V2, para A9.7.13. The shelf-life codes and
   their periods come from the Supply Quick Reference Data workbook (inqCodes.json, I.shelf). */

export const SRC = {
  start: "ILS-S User's Manual Ch 41, SLAR fields (DOM, Date Shipped); Ch 31, para 31.21.5",
  end: "ILS-S User's Manual Ch 41, SLAR fields (Date of Expiration, Next Inspect/Test Date)",
  cc: "ILS-S User's Manual Ch 41, SLAR fields (Condition Code) and Table 41-5",
  dvd: "ILS-S User's Manual Ch 31, paras 31.1.5 and 31.21.5",
  receipt: 'DAFI 24-602V2, para A9.7.13',
  itc: "ILS-S User's Manual Ch 41, SLIER data, Table 41-6 and para 41.5.3.5",
  label: "ILS-S User's Manual Ch 41, extension label data (Authority)",
};

/* Inspection Type Codes on the SLIER (Ch 41). Visual inspection is always needed, so ILS-S keeps one code:
   L means visual and lab, M visual and machine, R visual and restorative. [code, meaning, when action is due] */
export const ITC = {
  V: ['Visual inspection only', 'Visual inspection is due when 6 months or less of shelf life remains. A pass adds the extension months to the original next inspect/test date.'],
  L: ['Visual inspection and laboratory testing at a DoD-approved shelf-life laboratory', 'The item must be managed by contract, batch/lot and DOM (CLD). A lab test is due when 9 months or less remains. If the lab test passes and a visual inspection of the rest of the stock passes, the lab sets the new next inspect/test date (recorded on the SLCER).'],
  M: ['Visual inspection and machine testing', 'Action is due when 45 days or less remains (the ILS-S program office can change the 45 days). The machine test must be done before ILS-S computes the extension.'],
  R: ['Visual inspection and restorative action', 'Action is due when 45 days or less remains (the ILS-S program office can change the 45 days). The restorative action must be done before ILS-S computes the extension.'],
};

/* Condition codes as ILS-S uses them on Shelf Life Asset Records (Table 41-1 and Table 41-5). */
export const SLAR_CC = [
  ['A', '6 months or more of shelf life remains (Table 41-5, rule 1).'],
  ['B', 'Less than 6 months but at least 3 months remains. Kept on the SLAR only; the SBSS item record still shows A (rule 2).'],
  ['C', 'Less than 3 months remains, not expired. Kept on the SLAR only; the SBSS item record still shows A (rule 3).'],
  ['J', 'Expired: Type I and hazardous (Health Hazard Flag or IEX 9), rule 4; or Type II (extendable), rule 6. ILS-S processes an FCC on warehouse SLARs.'],
  ['F', 'Expired and ERRCD XD or XF, Type I or II (rule 5). ILS-S processes an FCC on warehouse SLARs.'],
  ['H', 'Expired, all others: not hazardous, not reparable, not extendable (rule 7). The FCC normally produces an A5J document.'],
  ['U', 'Unknown: used inside ILS-S only, never on external transactions or documents. Assigned when an asset on a detail (RSP, MSK, WRM, SP or unserviceable) expires, so a person can review it and turn it in, or when the automatic FCC rejects or errors.'],
];

/* Authority entered on the DD Form 2477 shelf-life extension label. */
export const LABEL_AUTH = [
  ['QSL', 'Authority on the extension label for ITC L (visual and lab test) items.'],
  ['MQCSS', 'Authority on the extension label for all other ITCs: V (visual only), V and M, V and R.'],
];
export const labelAuthority = itc => (itc === 'L' ? 'QSL' : 'MQCSS');

/* One shelf-life code from the table: type (1 = not extendable, 2 = extendable) and months, when the code fixes them. */
export function slcInfo(I, code) {
  const text = (I.shelf || {})[code];
  if (!text) return null;
  if (code === '0') return { code, text, type: 0, months: 0 };
  const type = /\(Type II/.test(text) ? 2 : 1;
  const m = text.match(/^(\d+) Months?/);
  return { code, text, type, months: m ? +m[1] : null };
}

export const firstOfMonth = d => new Date(d.getFullYear(), d.getMonth(), 1);
export function addMonths(d, n) {
  const day = d.getDate(), x = new Date(d.getFullYear(), d.getMonth() + n, 1);
  x.setDate(Math.min(day, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate()));
  return x;
}
const DAY = 86400000;
const days = (a, b) => Math.round((b - a) / DAY);
export const fsc8040 = fsc => /^8040/.test(fsc || '');

/* Whole months from a to b (b after a), counting a month only once its day is reached. */
export function wholeMonths(a, b) {
  let n = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
  if (b.getDate() < a.getDate()) n--;
  return Math.max(0, n);
}

/* The condition code ILS-S keeps on the SLAR. Expired items follow Table 41-5, rules 4-7, in order. */
export function slarCondition({ type, end, asOf, errcd, hazardous, location }) {
  if (addMonths(asOf, 6) <= end) return { cc: 'A', why: '6 months or more of shelf life remains.' };
  if (addMonths(asOf, 3) <= end) return { cc: 'B', why: 'Less than 6 months, but at least 3 months, remains. B is kept on the SLAR only; the SBSS item record still shows A.' };
  if (asOf < end) return { cc: 'C', why: 'Less than 3 months remains, but it has not expired. C is kept on the SLAR only; the SBSS item record still shows A.' };
  if (location === 'detail') return { cc: 'U', why: 'Expired on a detail (RSP, MSK, WRM, SP or unserviceable). ILS-S does not process an FCC against detail balances; it sets U (unknown) on the SLAR so a person reviews it and turns it in as needed. U is internal to ILS-S only (Table 41-5).' };
  if (type === 1 && hazardous) return { cc: 'J', why: 'Expired, Type I (not extendable) and hazardous (Health Hazard Flag or IEX 9). Table 41-5, rule 4.' };
  if (/^X[DF]/.test(errcd || '')) return { cc: 'F', why: 'Expired and ERRCD XD or XF, whether Type I or II. Table 41-5, rule 5.' };
  if (type === 2) return { cc: 'J', why: 'Expired and Type II (extendable). Table 41-5, rule 6.' };
  return { cc: 'H', why: 'Expired, not hazardous, not reparable and not extendable. Table 41-5, rule 7.' };
}

/* What Inbound Cargo does with the receipt (DAFI 24-602V2, A9.7.13). */
export function receiptAction({ type, expired, errcd }) {
  const steps = [];
  if (!expired) {
    steps.push('Make sure the label on each item clearly states the expiration date (A9.7.13.1).');
    steps.push('Sign or stamp block 27 of the DD Form 1348-1A to verify the shelf-life date on the tag or label and the paperwork are correct, then process the receipt (A9.7.13.2).');
    return steps;
  }
  const xb3 = errcd === 'XB3', known = !!errcd;
  const cc = known ? (xb3 ? 'supply condition code H (it automatically creates an unserviceable document to transfer the property to DLA Disposition Services)' : `supply condition code F (it requests disposition instructions or creates an unserviceable shipping document)`)
    : 'supply condition code H if the ERRCD is XB3, or F for any other ERRCD';
  if (type === 1) steps.push(`Type I cannot be extended. Receipt it with ${cc} (A9.7.13.3.1).`);
  else {
    steps.push('If the inspection/test date can be extended, a qualified inspector (not a limited inspector) extends it, and Inbound Cargo receipts the property as serviceable (A9.7.13.3.2.1).');
    steps.push('If it needs a serviceability check by a technical specialist, forward it to the Inspection Section after the receipt is processed (A9.7.13.3.2.2).');
    steps.push(`If the date cannot be extended, receipt it with ${cc} (A9.7.13.3.2.3).`);
  }
  return steps;
}

/* Months added by the extensions done so far. One value applies to every extension; a list gives each one in turn. */
export function parseExtMonths(text) {
  return String(text || '').split(/[\s,]+/).filter(Boolean).map(Number).filter(n => Number.isInteger(n) && n > 0);
}
export function extensionTotal(list, done) {
  if (!done) return 0;
  if (!list.length) return null;
  if (list.length > 1 && done > list.length) return null;
  let n = 0;
  for (let i = 0; i < done; i++) n += list[Math.min(i, list.length - 1)];
  return n;
}

/* When the next extension action is due for a Type II item, by ITC (Table 41-6). */
export function nextAction(itc, end, now) {
  if (!ITC[itc]) return null;
  const due = itc === 'L' ? addMonths(end, -9) : itc === 'V' ? addMonths(end, -6) : new Date(end.getTime() - 45 * DAY);
  const what = itc === 'L' ? 'Lab test (send a sample of the batch to a DoD-approved lab), then a visual inspection'
    : itc === 'V' ? 'Visual inspection' : itc === 'M' ? 'Machine test and visual inspection' : 'Restorative action and visual inspection';
  return { due, what, now: now >= due };
}

/* Works out the dates, remaining life and condition code for one shelf-life item. */
export function computeShelfLife(I, { code, months, startMonth, shippedMonth, useShipped, fsc, asOf, errcd, hazardous, location, itc, extMonths, maxExt, extDone, labMonth }) {
  const slc = slcInfo(I, code);
  if (!slc) return { error: 'Pick a shelf-life code.' };
  if (slc.type === 0) return { slc, none: true };
  const period = slc.months ?? (+months > 0 ? +months : null);
  if (!period) return { slc, error: code === 'X' ? 'Code X is a Type II period over 60 months: enter the number of months.' : 'This code has no fixed period: enter the number of months.' };
  const shipped = !!useShipped && fsc8040(fsc);
  const startRaw = shipped ? shippedMonth : startMonth;
  if (!startRaw) return { slc, period, error: shipped ? 'Enter the month and year shipped.' : 'Enter the month and year of manufacture (DOM).' };
  const start = firstOfMonth(startRaw);
  const now = asOf || new Date();
  if (start > now) return { slc, period, error: `The ${shipped ? 'date shipped' : 'DOM'} cannot be in the future (ILS-S rejects a future DOM).` };
  const origEnd = addMonths(start, period);
  let end = origEnd, ext = null;
  if (slc.type === 2 && itc) {
    const done = +extDone || 0, max = maxExt === '' || maxExt == null ? null : +maxExt;
    if (max != null && done > max) return { slc, period, error: `Extensions done (${done}) cannot be more than the maximum allowed (${max}).` };
    if (itc === 'L' && done > 0) {
      if (!labMonth) return { slc, period, error: 'For ITC L the lab sets the new next inspect/test date: enter it from the SLCER (month and year).' };
      end = firstOfMonth(labMonth);
    } else if (done > 0) {
      const add = extensionTotal(parseExtMonths(extMonths), done);
      if (add == null) return { slc, period, error: 'Enter the extension months from the SLIER: one number if every extension is the same, or one per extension (e.g. 30,20,10).' };
      end = addMonths(origEnd, add);
    }
    ext = { itc, meaning: ITC[itc][0], done, max, left: max == null ? null : max - done, origEnd, authority: labelAuthority(itc) };
  }
  const expired = now >= end;
  const left = expired ? 0 : days(now, end);
  const total = days(start, end);
  const pct = Math.max(0, Math.min(100, (left / total) * 100));
  return {
    slc, period, start, end, expired, left, pct,
    basis: shipped ? 'Date shipped (FSC 8040)' : 'Date of manufacture (DOM)',
    endLabel: slc.type === 1 ? 'Date of expiration (DOE)' : 'Next inspect/test date',
    monthsLeft: expired ? 0 : wholeMonths(now, end),
    dvdOk: pct >= 85,
    ext, next: ext && !expired ? nextAction(itc, end, now) : null,
    slar: slarCondition({ type: slc.type, end, asOf: now, errcd, hazardous, location }),
    receipt: receiptAction({ type: slc.type, expired, errcd }),
  };
}
