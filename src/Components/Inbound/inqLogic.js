/* INQSN decoder: reads an ILS-S stock number inquiry printout (pasted text or PDF), splits it into the item record and
   its detail records, and explains each field with inqFields.js and the code tables in cthCodes.json and inqCodes.json. */
import { fmtDate, fmtNsn, julian4, julian5, orgInfo } from './cthLogic';
import { fieldDef, julian7 } from './inqFields';

const KEY = /(?:^|\s)(JCS PROJECT|[A-Z0-9][A-Z0-9&/-]*):/g;
const RECORD = /^([A-Z][A-Z0-9 -]*?)\s*\((\d{3})\)\s*(.*)$/;
const HEADER = /^INQ(SN|DN|PN)(\S+)\s*(.*)$/;
const NOTICE = /^(S\d{3})\s+(MGT|REJ)\s+(.*)$/;

/* Splits "KEY: value   KEY2: value" text into fields. Values may hold single spaces; keys always end in a colon. */
export function splitFields(s) {
  const out = [];
  const hits = [...s.matchAll(KEY)].filter(m => /[A-Z]/.test(m[1]));
  hits.forEach((m, i) => {
    const start = m.index + m[0].length, end = i + 1 < hits.length ? hits[i + 1].index : s.length;
    out.push({ key: m[1], value: s.slice(start, end).trim() });
  });
  return out;
}

export function parseInq(text) {
  const out = { header: null, records: [], ended: false, skipped: [], notices: [] };
  let cur = null, note = null;
  for (const raw of String(text || '').replace(/\r/g, '').split('\n')) {
    const s = raw.trim();
    if (!s || s === 'INQUIRY' || /^PROCESSING COMPLETE/.test(s) || /^DOC-TYPE\s*=/.test(s)) continue;
    if (/END OF INQUIRY/.test(s)) { out.ended = true; cur = null; note = null; continue; }
    // Management and reject notices (ILS-S User's Manual App 13, para 7.33): "S036 MGT INPUT FORMAT ERROR   5970016118586LG01  1245ALL".
    const n = s.match(NOTICE);
    if (n) {
      const [title, ...rest] = n[3].split(/\s{2,}/);
      note = { code: n[1], kind: n[2], title: title.trim(), echo: rest.join(' ').split(/\s+/).filter(Boolean), detail: [], after: out.records.length };
      out.notices.push(note); cur = null; continue;
    }
    if (note && !cur && !s.match(RECORD) && !s.match(HEADER) && !splitFields(s).length) { note.detail.push(s); continue; }
    const h = s.match(HEADER);
    if (h) note = null;
    if (h && !out.header) { out.header = { type: h[1], target: h[2], rest: h[3], raw: s }; continue; }
    const r = s.match(RECORD);
    if (r) {
      note = null;
      cur = { i: out.records.length, title: r[1].trim(), id: r[2], fields: [] };
      out.records.push(cur);
      const eq = r[3].match(/^([A-Z-]+)\s*=\s*(\S+)/);
      if (eq) cur.stk = eq[2]; else cur.fields.push(...splitFields(r[3]));
      continue;
    }
    const f = splitFields(s);
    if (cur && f.length) cur.fields.push(...f); else out.skipped.push(s);
  }
  for (const rec of out.records) rec.get = key => (rec.fields.find(f => f.key === key) || {}).value || '';
  return out;
}

/* The first line of the printout: what was asked for, per ILS-S User's Manual App 13 (was AFH 23-123 V2 Pt 2), Table 4.5. */
export function decodeHeader(C, I, h) {
  if (!h) return [];
  const parts = [{ label: 'Inquiry type', value: `INQ${h.type}`, note: { SN: 'Stock number inquiry', DN: 'Document number inquiry', PN: 'Part number inquiry' }[h.type] }];
  // Stock number (positions 6-18), MMAC (19-20) and system designator (21-22) can run together: 5970016118586LG01.
  const stk = h.target.match(/^(\d{13})([A-Z]{2})?(\d{2})?$/);
  parts.push(stk ? { label: 'Stock number', value: fmtNsn(stk[1]) + (stk[2] ? ` ${stk[2]}` : ''), note: [C.fsc[stk[1].slice(0, 4)], stk[2] && `MMAC ${stk[2]}`].filter(Boolean).join(' · ') } : { label: h.type === 'DN' ? 'Document number' : 'Searched for', value: h.target });
  const t = h.rest.split(/\s+/).filter(Boolean);
  if (stk && stk[3]) t.unshift(stk[3]);
  const stamp = t.length && /^\d{11}$/.test(t[t.length - 1]) ? t.pop() : '';
  if (t[0] && /^[A-Z0-9]{2}$/.test(t[0]) && !/^[A-Z]{3}/.test(t[0])) parts.push({ label: 'System designator', value: t.shift(), note: '01 is operation assets. Left blank on the screen, the inquiry covers every system designator (Table 4.5 note 4).' });
  if (t[0] && /^[A-Z0-9]{1,18}$/.test(t[0]) && retrieval(I, t[0]).length) {
    const codes = t.shift();
    const sd = (parts.find(p => p.label === 'System designator') || {}).value || '';
    parts.push({ label: 'Retrieval codes', value: codes, note: retrieval(I, codes).map(c => `${c.code}: ${c.text}`).join(' · '), problems: checkRetrieval(I, codes, { sd }).filter(p => p.level === 'error') });
  }
  if (t.length) parts.push({ label: 'Org / shop or reference data', value: t.join(' '), note: /^[A-Z]{2}[A-Z0-9]{4}$/.test(t[0]) ? 'Reads as a DoDAAC: the account the inquiry was run against.' : 'Whatever was typed in the org, shop or reference boxes.' });
  if (stamp) {
    const d = julian5(stamp.slice(1, 6));
    parts.push({ label: 'Processing stamp', value: stamp, note: d ? `Run ${fmtDate(d)}, serial ${stamp.slice(6)}. The system prints the date and serial here (Table 4.5 note 9).` : 'Date and serial the system printed (Table 4.5 note 9).' });
  }
  return parts;
}

/* Splits a retrieval code string ("156ALL") into its codes, per Tables 4.10 and 4.11. */
export function retrieval(I, s) {
  const out = [];
  let rest = s || '';
  if (rest.includes('ALL')) { out.push({ code: 'ALL', text: I.retrievalDetail.ALL }); rest = rest.replace('ALL', ''); }
  for (const c of rest) {
    const text = I.retrievalItem[c] || I.retrievalDetail[c];
    if (!text) return [];
    out.push({ code: c, text, item: !!I.retrievalItem[c] });
  }
  return out;
}

/* Problems with a retrieval code string, worst first. Each is { level: 'error' | 'warn', text, cite }.
   sd: the system designator typed (or '' if blank); flag: position 23 (R releveling, T trace). */
export function checkRetrieval(I, s, { sd, flag } = {}) {
  const out = [];
  const code = String(s || '').toUpperCase().replace(/\s+/g, '');
  if (!code) return [{ level: 'error', text: 'No retrieval codes. Enter at least one, such as 1ALL.', cite: 'Table 4.5 note 6' }];
  if (code.length > 18) out.push({ level: 'error', text: `${code.length} characters: the box holds 18.`, cite: 'Table 4.5, positions 25-42' });
  const all = (code.match(/ALL/g) || []).length;
  const letters = code.replace(/ALL/g, '').split('');
  const bad = letters.filter(c => !I.retrievalItem[c] && !I.retrievalDetail[c]);
  if (bad.length) out.push({ level: 'error', text: `${[...new Set(bad)].join(', ')} ${bad.length > 1 ? 'are not retrieval codes' : 'is not a retrieval code'}.`, cite: 'Tables 4.10 and 4.11' });
  const dup = [...new Set(letters.filter((c, i) => letters.indexOf(c) !== i))];
  if (all > 1) dup.unshift('ALL');
  if (dup.length) out.push({ level: 'error', text: `${dup.join(', ')} ${dup.length > 1 ? 'are' : 'is'} entered more than once.`, cite: 'Tables 4.10 and 4.11' });
  const has = c => letters.includes(c);
  if (has('1') && has('2')) out.push({ level: 'error', cite: 'Table 4.10; ILS-S rejected 1245ALL with S036 INVALID RETRIEVAL CODE',
    text: 'Codes 1 and 2 cannot be used together. They are two versions of the same item record: 1 prints the complete record, 2 prints a short one. Choose one. Codes 4, 5, 6, N and Z can be added to either one. For example, 156ALL works.' });
  if (has('4') && sd === '') out.push({ level: 'error', text: 'Code 4 (transaction history) needs a system designator, such as 01.', cite: 'Table 4.5 note 4a' });
  if (has('4') && flag === 'R') out.push({ level: 'error', text: 'Releveling data (R) cannot be requested with transaction history (4).', cite: 'Table 4.5 note 5a' });
  if (all && letters.some(c => I.retrievalDetail[c])) out.push({ level: 'warn', text: 'ALL already prints every detail record, so the detail letters add nothing.', cite: 'Table 4.11' });
  if (has('Z')) out.push({ level: 'warn', text: 'With Z, list the detail record numbers you want on line 2 (the Selected Detail # boxes).', cite: 'Table 4.5 note 12' });
  return out;
}

/* Inquiry notices from ILS-S User's Manual App 13 (was AFH 23-123 V2 Pt 2), para 7.33.1, in plain English. */
export const NOTICES = {
  S032: ['No transaction history was found for this stock number and system designator, so retrieval code 4 had nothing to print. Code 4 prints only the current day\'s transactions (para 4.30.1), and once the daily reports run that day\'s history records are cleared (see S033). For older transactions, use the CTH or the daily document register', '7.33.1.31'],
  S033: ['A code 4 (transaction history) inquiry is not allowed right now. The daily reports have already run and cleared today\'s transaction history. Use the daily transaction or document register instead', '7.33.1.32'],
  S034: ['ILS-S could not find the record asked for. Check the stock number, system designator and codes, then run it again', '7.33.1.33'],
  S035: ['Not an error: the inquiry data ends here and the requirements computation (releveling) data begins. It is for information only and changes nothing', '7.33.1.34'],
  S036: ['The inquiry was not run: the input failed the inquiry program\'s format checks. Correct it and run it again', '7.33.1.35'],
  S037: ['The org/shop code typed in could not be found. Check it and run the inquiry again', '7.33.1.36'],
};

/* Detail retrieval letters (Table 4.11) and the detail record numbers they print (App 14, Ch 8). */
const DETAIL_RECORDS = { B: ['201', '250'], C: ['215'], D: ['203'], E: ['207'], F: ['221'], G: ['223'], I: ['202'], J: ['229'], K: ['225'], L: ['216'], M: ['217'], O: ['205'], P: ['218'], R: ['213'], S: ['208', '209', '210', '211', '212'], T: ['220'], V: ['214'], W: ['230'], X: ['206'], Y: ['228'] };

/* For each retrieval code asked for on line 1, what the printout returned, and a likely reason when it returned nothing. */
export function whatCameBack(I, inq) {
  const codes = inq.header ? (inq.header.rest.split(/\s+/).find(t => /^[A-Z0-9]{1,18}$/.test(t) && !/^\d{2}$/.test(t) && retrieval(I, t).length) || '') : '';
  if (!codes) return [];
  const item = inq.records.find(r => r.id === '101');
  const g = k => (item ? item.get(k) : '');
  const ids = inq.records.map(r => r.id);
  const count = list => ids.filter(id => list.includes(id)).length;
  // A notice printed straight before END OF INQUIRY means ILS-S stopped there.
  const stop = inq.notices.find(n => n.after === inq.records.length);
  const stopNote = stop ? `The inquiry ended right after the ${stop.code} notice, so ILS-S may not have looked for this at all. Run it again without code 4 to check.` : '';
  return retrieval(I, codes).map(({ code, text }) => {
    const row = { code, text: text.split('. ')[0].replace(/ with short item record format/, ''), got: 0, why: '' };
    if (code === '1' || code === '2') { row.got = count(['101']); return row; }
    if (code === '4') {
      const n = inq.notices.find(x => x.code === 'S032' || x.code === 'S033');
      row.why = n ? `${n.code}: ${n.code === 'S032' ? 'no transaction history for this item today. History only covers the current processing day.' : 'the daily reports already cleared today\'s history.'}` : '';
      return row;
    }
    if (code === '5') { row.why = /^X[AB]/.test(g('ERRC')) ? `This is an expendable item (ERRC ${g('ERRC')}), so it has no repair cycle records.` : stopNote || 'No repair cycle records are open for this item.'; return row; }
    if (code === '6') { row.got = Math.max(0, count(['101']) - 1); if (!row.got) row.why = item && !g('ISG-NBR') ? 'ISG-NBR is blank: the item is not in an interchangeable and substitute group, so there are no other items to list.' : stopNote; return row; }
    if (code === 'ALL') { row.got = inq.records.filter(r => r.id.startsWith('2')).length; if (!row.got) row.why = stopNote || 'No detail records are on file for this item.'; return row; }
    const recs = DETAIL_RECORDS[code];
    const mapped = Object.values(DETAIL_RECORDS).flat();
    row.got = recs ? count(recs) : inq.records.filter(r => r.id.startsWith('2') && !mapped.includes(r.id)).length;
    if (!row.got) row.why = stopNote || `None on file for this item${recs ? ` (record ${recs.join(', ')})` : ''}.`;
    return row;
  });
}

/* Plain-English reading of a management or reject notice printed instead of (or before) the inquiry. */
export function explainNotice(I, n) {
  const echo = n.echo.join(' ');
  const out = { headline: `${n.code} ${n.kind} ${n.title}`, lines: [], problems: [] };
  const known = NOTICES[n.code];
  if (known) out.lines.push(`${known[0]} (ILS-S User's Manual App 13, para ${known[1]}).`);
  else out.lines.push(`ILS-S printed notice ${n.code}. Look it up in the ILS-S User's Manual App 13 (was AFH 23-123 V2 Pt 2), para 7.33.`);
  if (echo) out.lines.push(n.code === 'S036' ? `ILS-S repeats what was typed so you can find the mistake: ${echo}.` : `It names what it was looking for: ${echo}.`);
  for (const d of n.detail) {
    const m = d.match(/^(.*?)\s+SSG USE\s+(\S+)/);
    if (m) out.lines.push(`"${m[1]}" is the reason. "SSG USE ${m[2]}" is a program reference for the system's help desk (SSG is now AFMC SCM-R). You do not need to do anything with it.`);
    else out.lines.push(d);
  }
  if (n.detail.some(d => /RETRIEVAL CODE/.test(d))) {
    const code = n.echo.find(t => /^[A-Z0-9]{1,18}$/.test(t) && !/^\d{13}/.test(t)) || '';
    const sd = (n.echo.join(' ').match(/^\d{13}[A-Z]{0,2}(\d{2})/) || [])[1];
    out.problems = checkRetrieval(I, code, { sd: sd === undefined ? undefined : sd }).filter(p => p.level === 'error');
    out.code = code;
    if (!out.problems.length) out.lines.push(`The decoder found no rule that ${code} breaks. Try running the item record code (1 or 2) and the extra codes as separate inquiries.`);
  }
  return out;
}

/* One field, explained. */
export function explainField(C, I, rec, key, value, ref) {
  const def = fieldDef(rec.id, key);
  if (!def) return { key, value, name: key, plain: '', note: '', known: false };
  const [group, name, plain, dec] = def;
  let note = '';
  if (value && dec) note = dec(value, C, I, { ref, rec }) || '';
  const m = rec.id === '216' && key === 'DOCUMENT-NBR' && value.match(/^([A-Z])(\d{3})([A-Z0-9]{2})(\d{4})(\w{4})$/);
  if (m) {
    const d = julian4(m[4], ref), act = (C.activity || {})[m[1]], org = orgInfo(C, +m[2]);
    note = [`Activity ${m[1]}${act ? ` (${act.replace(/\.$/, '').toLowerCase()})` : ''}`, `org ${m[2]}${org && org.length < 40 ? ` (${org})` : ''}`, `shop ${m[3]}`, d ? `loaded ${fmtDate(d)}` : '', `serial ${m[5]}`].filter(Boolean).join(', ');
  }
  return { key, value, name, plain, note, group, known: true };
}

export function recordTitle(I, rec) {
  if (rec.id === '101') return 'Item record';
  if (rec.id === '022') return 'Cost record';
  const d = I.detail[rec.id];
  return d ? d[0] : rec.title.replace(/-/g, ' ').toLowerCase().replace(/^./, c => c.toUpperCase());
}
export function recordPurpose(I, rec) {
  if (rec.id === '101') return 'The main record for the stock number: what it is, how much is on hand, its levels, demands and codes.';
  if (rec.id === '022') return 'Prices and costs for the item, including the moving average cost.';
  return (I.detail[rec.id] || ['', ''])[1];
}

const money = s => { const n = parseFloat(String(s || '').replace(/[$,]/g, '')); return Number.isFinite(n) ? n : null; };
const dollars = n => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/* The whole inquiry in a few plain sentences. */
export function inqSummary(C, I, inq, ref) {
  const out = [];
  const item = inq.records.find(r => r.id === '101');
  if (item) {
    const g = item.get, nsn = g('STK-NBR').slice(0, 13);
    const name = [g('NOUN-1-19'), g('NOUN-20-32')].filter(Boolean).join('');
    const e = C.errcd[g('ERRC')], cls = C.fsc[nsn.slice(0, 4)];
    const up = money(g('UP'));
    const mmac = g('STK-NBR').slice(13);
    out.push(`${name || 'This item'} (${fmtNsn(nsn)}${mmac ? ` ${mmac}` : ''}) is ${e ? (g('ERRC')[0] === 'X' ? 'an expendable item (used up, not repaired by the base)' : 'a nonexpendable item') : 'an item'}${cls ? ` in the "${cls}" supply class` : ''}${up != null ? `, priced at ${dollars(up)} per ${g('UI') || 'unit'}` : ''}.`);
    const bal = g('SER/BAL');
    if (bal) out.push(`${bal} serviceable ${+bal === 1 ? 'unit is' : 'units are'} on the shelf${g('WHSE-LOC') ? ` at warehouse location ${g('WHSE-LOC')}` : ''}.`);
    if (g('DMD-LVL')) out.push(`The demand level (the stock level ILS-S computed from customer demand) is ${+g('DMD-LVL')}.`);
    const dmds = ['DMDS-CURRENT', 'DMDS-PS-6-MO', 'DMDS-7-12-MO'].map(k => +g(k) || 0);
    const dold = julian7(g('DOLD'));
    out.push(`${dmds.some(Boolean) ? `Customer demands: ${dmds[0]} this period, ${dmds[1]} in the past 6 months, ${dmds[2]} from 7 to 12 months ago.` : 'No customer demands in the past 12 months.'}${dold ? ` The last demand was ${fmtDate(dold)}.` : ''}`);
    const dolt = julian7(g('DOLT')), doli = julian7(g('DOLI'));
    if (dolt || doli) out.push([dolt && `Last transaction ${fmtDate(dolt)}`, doli && `last inventory ${fmtDate(doli)}`].filter(Boolean).join('; ') + '.');
    const b = I.budget[g('BUD-CD')];
    if (b) out.push(`Budget code ${g('BUD-CD')}: paid for by the ${b[1].replace(/\bDIV\b/, 'Division')}.`);
    const exc = [['EX', 'eex'], ['IX', 'iex'], ['RX', 'rex'], ['SX', 'sex']].filter(([k]) => g(k)).map(([k, t]) => `${k} ${g(k)} (${((I[t] || {})[g(k)] || 'not in the table').replace(/^\*/, '')})`);
    if (exc.length) out.push(`Exception codes set: ${exc.join('; ')}.`);
    if (g('FRZ-CD')) out.push(`The record is frozen (freeze code ${g('FRZ-CD')}): normal processing stops until it is cleared.`);
  }
  for (const r of inq.records.filter(x => x.id === '213')) {
    const doc = r.get('DOCUMENT-NBR'), d = /^\d{8}$/.test(doc) ? julian4(doc.slice(0, 4), ref) : null;
    const sfx = r.get('SUFFIX-CD'), diff = +r.get('QTY-OVR-SHRT') || 0;
    out.push(`Received ${r.get('QTY-RECEIVED') || '?'} on requisition ${doc}${sfx ? ` (suffix ${sfx}, one part of a split shipment)` : ''}${d ? `, ordered ${fmtDate(d)}` : ''}${r.get('EXTENDED-CST') ? `, worth ${r.get('EXTENDED-CST')}` : ''}, but the bill has not posted yet (received not billed).${diff ? ` The receipt differed from the shipping document by ${diff}.` : ''}`);
  }
  for (const r of inq.records.filter(x => x.id === '202')) {
    const doc = r.get('DOCUMENT-NBR'), d = /^\d{8}$/.test(doc) ? julian4(doc.slice(0, 4), ref) : null;
    const duo = r.get('DUO-DOC-NBR').replace(/\s/g, '');
    out.push(`Still due in: ${r.get('DUE-IN-QTY') || '?'} on requisition ${doc}${d ? `, ordered ${fmtDate(d)}` : ''}${r.get('PRIORITY') ? `, priority ${r.get('PRIORITY')}` : ''}${r.get('RID') ? ` from ${r.get('RID')}` : ''}. ${duo && !/^0+$/.test(duo) ? `It will fill a customer back order (due-out ${duo}).` : 'It is for stock, not for a waiting customer.'}`);
  }
  for (const r of inq.records.filter(x => x.id === '208')) {
    const st = I.status[r.get('STATUS')], est = julian7(r.get('EST-SHIP-DTE'));
    out.push(`Latest status on requisition ${r.get('DOCUMENT-NBR')}${r.get('SUFFIX-CD') ? ` (suffix ${r.get('SUFFIX-CD')})` : ''}: ${r.get('STATUS')}${st ? `, ${st.split('. ')[0].replace(/\.$/, '').toLowerCase()}` : ''}${r.get('QTY-THIS-ACT') ? `, for ${r.get('QTY-THIS-ACT')}` : ''}.${est ? ` Estimated ship date ${fmtDate(est)}.` : ''}`);
  }
  for (const r of inq.records.filter(x => x.id === '224')) {
    const shipped = julian7(r.get('DTE-SHIPPED')), cond = I.cond[r.get('MATERIAL-CON')], mode = I.mode[r.get('MODE-CD')];
    const orig = r.get('ORIG-TRIC'), tric = orig && [...new Set((C.tric[orig] || []).map(t => t[0]))].join(' / ');
    const inchk = julian7(r.get('INCHEKER-DT'));
    out.push(`Shipped ${r.get('QTY-SHIPPED') || '?'}${shipped ? ` on ${fmtDate(shipped)}` : ''}${cond ? ` in condition ${r.get('MATERIAL-CON')} (${cond[0].toLowerCase()})` : ''}${mode ? ` by ${mode.split(',')[0].toLowerCase()}` : ''}${r.get('TCN') ? `, TCN ${r.get('TCN')}` : ''}.${r.get('ORIG-TTPC') === '3A' ? ' It was a transfer to DLA Disposition Services (TTPC 3A).' : ''}${orig ? ` It started as ${orig}${tric ? ` (${tric.split(' / ')[0].toLowerCase()})` : ''}${r.get('ORIG-DOC-NBR') ? ` on document ${r.get('ORIG-DOC-NBR')}` : ''}.` : ''}${r.get('INCHEKER-CD') ? ` Inchecked in CMOS by ${r.get('INCHEKER-CD')}${inchk ? ` on ${fmtDate(inchk)}` : ''}.` : ''}`);
  }
  for (const r of inq.records.filter(x => x.id === '207')) {
    const m = r.get('DOCUMENT-NBR').match(/^[A-Z](\d{3})([A-Z0-9]{2})(\d{4})/), last = m && julian4(m[3], ref);
    out.push(`Bench stock watch: org ${m ? m[1] : '?'}, shop ${m ? m[2] : '?'} has ${r.get('NBR-OF-DMDS') || '?'} recorded ${+r.get('NBR-OF-DMDS') === 1 ? 'demand' : 'demands'} for this item${last ? `, last on ${fmtDate(last)}` : ''}. ILS-S tracks this use to see if the item should go on their bench stock.`);
  }
  const levels = inq.records.filter(x => x.id === '216');
  if (levels.length) {
    const total = levels.reduce((s, r) => s + (+r.get('AUTH-QTY') || 0), 0);
    const by = {};
    for (const r of levels) { const k = r.get('LVL-DIR-CD') || '?'; by[k] = (by[k] || 0) + 1; }
    const who = Object.entries(by).map(([k, n]) => `${n} directed by ${({ A: 'AFMC', C: 'command', D: 'USAF' })[k] || `code ${k}`}`).join(', ');
    out.push(`${plural(levels.length, 'special level', 'special levels')} (adjusted stock levels) ${levels.length === 1 ? 'is' : 'are'} loaded, authorizing ${total} in total: ${who}.`);
  }
  const others = [...new Set(inq.records.filter(x => !['101', '022', '202', '207', '208', '213', '216', '224'].includes(x.id)).map(x => recordTitle(I, x)))];
  if (others.length) out.push(`Other records on the printout: ${others.join(', ')}.`);
  return out;
}

/* Fields worth calling out for transportation: how it ships, how it is packed, and any hazards. */
export const SHIPPING_KEYS = ['CARGO-TYPE', 'NMFC', 'QUP', 'SHLF-LFE', 'HZRD-MAT-CD', 'HLTH-HZRD', 'CIC', 'DEMIL-CD', 'PREC-METALS', 'FOAM-IN-PLAC', 'NWRM'];
