/* Reject Guide logic: reads a pasted reject notice, finds its entry in rejects.json
   (ILS-S User's Manual App 13, Chapter 7) and turns the handbook text into plain steps. */
import { modernCite } from './sources';

export const SOURCE = "ILS-S User's Manual App 13 (was AFH 23-123 V2 Pt 2), Chapter 7";

/* App 13 para 7.3 and 7.4: what the two kinds of notice mean. */
export const KIND = {
  REJ: {
    label: 'Reject',
    short: 'Your input did NOT process.',
    long: 'ILS-S stopped the transaction and put every record back the way it was before you hit enter. Nothing changed. Fix the problem and input the transaction again. Work rejects as fast as you can, normally within 1 work day (App 13 para 7.3.1, 7.3.4).',
  },
  MGT: {
    label: 'Management notice',
    short: 'Your input DID process.',
    long: 'A management notice is not a reject. The transaction went through and the records were updated; the notice tells someone that a condition needs attention. Some management notices are for information only (App 13 para 7.4.1).',
  },
};

/* App 13 para 7.5: what each number range is for. */
export function rangeOf(id) {
  if (/^F/.test(id)) return 'F-series: file maintenance (loading and changing records) (para 7.30)';
  if (/^I/.test(id)) return 'I-series: normal inline transactions (para 7.31)';
  if (/^R/.test(id)) return 'R-series: reports and end-of-day (para 7.32)';
  if (/^S/.test(id)) return 'S-series: needs the RPS console operator or answers an inquiry (para 7.33)';
  if (/^P/.test(id)) return 'P-series: personal computer programs (para 7.36)';
  const n = Number(id);
  if (Number.isNaN(n)) return '';
  if (n === 0) return 'Program error: no reject number was set (para 7.7.3)';
  if (n <= 249) return '001-249: file maintenance transactions (para 7.5.1)';
  if (n <= 499) return '250-499: normal inline transactions such as issues, turn-ins and receipts (para 7.5.2)';
  if (n <= 649) return '500-649: reports and end-of-day (para 7.5.3)';
  if (n >= 736 && n <= 754) return '736-754: record relationship errors for the RPS console operator (para 7.5.4.1)';
  if (n >= 760 && n <= 789) return '760-789: errors that bring the computer to an orderly halt (para 7.5.4.2)';
  if (n <= 849) return '650-849: rejects that need the RPS console operator (para 7.5.4)';
  return '850-999: accounting and finance transactions (para 7.5.5)';
}

/* Office symbols printed after the dash on a notice. Only offices the manual itself names are decoded
   (the NOTE: line on each entry, and para 7.2.1 Notes 3, 5 and 6). */
export const OFFICES = {
  INITIATOR: 'Whoever input the transaction (you, if you keyed it).',
  ORIGINATOR: 'Whoever input the transaction (you, if you keyed it).',
  LGSCD: 'LRS Customer Service (Records Maintenance at AFMC SCM-R for some items).',
  LGSMS: 'LRS Customer Service / AFMC SCM-R Stock Control Activity.',
  LGSME: 'LRS Customer Service / AFMC SCM-R Equipment Activity.',
  LGSMA: 'LRS Customer Service / AFMC SCM-R Equipment Activity.',
  LGSCW: 'LRS War Readiness.',
  LGSDS: 'LRS Storage.',
  LGSPC: 'Functional Systems Management (LGLOS). The notice still prints the old symbol LGSPC (para 7.2.1 Note 3).',
  LGLOS: 'Functional Systems Management (LGLOS).',
};

/* Old names the notices still print (para 7.2.1 Notes and the notes on many entries). */
export function modernOffice(s) {
  return String(s || '')
    .replace(/\bGLSC SYS(?:TEMS|ETMS) FLIGHT\b/gi, 'AFMC SCM-R Computer Operations Activity')
    .replace(/\bLRS SYSTEMS MANAGEMENT\b/gi, 'Functional Systems Management (LGLOS)')
    .replace(/\bGLSC\b/g, 'AFMC SCM-R')
    .replace(/\bAFGLSC\b/g, 'AFMC SCM-R');
}

export function whoFixes(e) {
  const out = [];
  const codes = String(e.who || '').split('/').map(s => s.trim()).filter(Boolean);
  for (const c of codes) {
    if (OFFICES[c]) out.push({ code: c, text: OFFICES[c] });
    else if (/^[A-Z]{3,}$/.test(c) && /^LG/.test(c)) out.push({ code: c, text: 'An older LRS office symbol printed on the notice. Ask your LRS which section works it today.' });
    else out.push({ code: c, text: '' });
  }
  if (e.whoText) {
    const words = titleCase(modernOffice(e.whoText));
    if (out.length) out[0] = { ...out[0], text: out[0].code === 'LGSPC' ? out[0].text : `${words}.` };
    else out.push({ code: '', text: `${words}.` });
  }
  const dist = e.blocks.findIndex(b => b[0] === 'label' && b[1] === 'DISTRIBUTION');
  if (dist >= 0 && e.blocks[dist + 1] && typeof e.blocks[dist + 1][1] === 'string') out.push({ code: '', text: modernOffice(e.blocks[dist + 1][1]) });
  return out;
}

/* Words the notices shorten. Whole tokens only. */
const ABBR = {
  STK: 'stock', NR: 'number', NBR: 'number', NUM: 'number', 'S/N': 'stock number', 'I/R': 'item record', IR: 'item record',
  'D/I': 'due-in', 'D/O': 'due-out', DTL: 'detail', DTLS: 'details', QTY: 'quantity', QTYS: 'quantities', DOC: 'document',
  REQN: 'requisition', REQNS: 'requisitions', AUTH: 'authorized', ORG: 'organization', CD: 'code', CDS: 'codes',
  SYS: 'system', DESIG: 'designator', ADJ: 'adjustment', BAL: 'balance', 'U/I': 'unit of issue', UI: 'unit of issue',
  CHG: 'change', CHNG: 'change', UNSERV: 'unserviceable', SERV: 'serviceable', EQUIP: 'equipment', NOMEN: 'nomenclature',
  MGMT: 'management', ACCT: 'account', RCPT: 'receipt', 'W/': 'with', 'W/O': 'without', PRI: 'priority', FLG: 'flag',
  IND: 'indicator', LOC: 'location', WHSE: 'warehouse', RCD: 'record', TYP: 'type', AMT: 'amount', INVAL: 'invalid',
  ITM: 'item', 'O/H': 'on-hand', OH: 'on-hand', DUP: 'duplicate', CHAP: 'chapter', SUP: 'supply', PT: 'point',
};
/* Kept in capitals: codes a trainee looks up by their letters. */
const KEEP = new Set(['TRIC', 'TRICS', 'DIC', 'RIC', 'FSC', 'NSN', 'NIIN', 'ERRCD', 'SRAN', 'DODAAC', 'MICAP', 'LPS', 'TEX', 'ISG', 'EMC',
  'MRA', 'MAQ', 'SRD', 'UTC', 'DIFM', 'MSK', 'MRSP', 'IRSP', 'EOQ', 'NPPC', 'REX', 'IEX', 'SEX', 'EEX', 'SPC', 'TTPC', 'QUP', 'CIIC',
  'DEMIL', 'AFEMS', 'SBSS', 'ILS-S', 'RPS', 'CAMS', 'DRMS', 'DLA', 'GSA', 'AFMC', 'SCM-R', 'LRS', 'DFAS', 'PFMR', 'OCCR', 'BPO',
  'SDR', 'DOR', 'TCN', 'POS', 'RVP', 'EOD', 'GVP', 'SPS', 'LP', 'USERID', 'ID', 'JCN', 'SMAG', 'CSAG', 'MSD', 'TIN', 'TRM', 'DD', 'AF']);
const SMALL = new Set(['A', 'AN', 'THE', 'AND', 'OR', 'NOT', 'IS', 'IN', 'ON', 'TO', 'OF', 'FOR', 'BY', 'NO', 'HAS', 'BE', 'ARE', 'WAS',
  'ALL', 'ANY', 'ONE', 'OUT', 'BUT', 'CAN', 'MAY', 'PER', 'VIA', 'DUE', 'SET', 'NEW', 'OLD', 'USE', 'TOO', 'ADD', 'AT', 'AS', 'IF',
  'IT', 'ITS', 'OFF', 'WITH', 'FROM', 'THAN', 'THIS', 'THAT', 'SEE', 'NOW', 'BAD', 'TWO', 'GET', 'RUN', 'MAX', 'MIN', 'ZERO', 'FILE']);

function word(t) {
  const up = t.toUpperCase();
  if (ABBR[up]) return ABBR[up];
  const core = up.replace(/[^A-Z0-9/&-]/g, '');
  if (KEEP.has(core) || /\d/.test(core)) return t;
  if (core.length <= 3 && !SMALL.has(core)) return t;       // short capitals are usually codes (REC, ISU, SRD)
  return t.toLowerCase();
}

/* "MUST HAVE BASIC STK NR LOADED PRIOR TO LOADING DASH S/N" -> "Must have basic stock number loaded prior to loading dash stock number". */
export function plainTitle(title) {
  const s = String(title || '').split(/(\s+)/).map(t => (/\s/.test(t) || !t ? t : t.split(/(?=[,;:)])|(?<=[(])/).map(word).join(''))).join('');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function titleCase(s) {
  return String(s || '').toLowerCase().replace(/\b([a-z])/g, c => c.toUpperCase())
    .replace(/\b(Lrs|Afmc|Scm-R|Glsc|Lglos|Rps|Bpo|Dfas|Fso|A&f)\b/gi, m => m.toUpperCase().replace('SCM-R', 'SCM-R'));
}

/* Splits a paragraph into sentences without breaking "Sec. 5G", "Para. 7.28." or "e.g.". */
export function sentences(text) {
  const keep = String(text).replace(/\b(Sec|Para|Ch|Vol|Pt|No|Nr|e\.g|i\.e|etc|Fig|Attch|Table|pos|Pos|vs|approx)\.(?=\s)/g, '$1\uE000')
    .replace(/(\d)\.(?=\d)/g, '$1\uE001');
  return keep.split(/(?<=[.!?])\s+(?=[A-Z(*"“])/).map(s => s.replace(/\uE000/g, '.').replace(/\uE001/g, '.').trim()).filter(Boolean);
}

/* Cuts the entry's blocks into sections by their FORMAT / TRIC / ACTION / DISTRIBUTION labels. */
export function sections(e) {
  const out = { intro: [], FORMAT: [], TRIC: [], ACTION: [], DISTRIBUTION: [], notes: [], tables: [] };
  let at = 'intro';
  for (const b of e.blocks) {
    if (b[0] === 'label') { at = b[1]; continue; }
    if (b[0] === 'table') { out.tables.push(b[1]); continue; }
    if (b[0] === 'note' && !/^While (AF)?GLSC|^While LGSPC/i.test(b[1])) { out.notes.push(b[1]); continue; }
    if (b[0] === 'note') continue;
    out[at].push(b);
  }
  return out;
}

const MARK = /^(\d{1,2}|[a-z]|\(\d+\))\.?\s+/;

/* The ACTION text as steps: numbered items become steps, lettered items become sub-steps,
   and a plain paragraph is split into one step per sentence. */
export function steps(e) {
  const s = sections(e);
  // A numbered item printed before the ACTION: label (the PDF puts the label after item 1 on some pages) still belongs to it.
  const early = s.intro.filter(b => b[0] === 'li' && /^\d{1,2}\.\s/.test(b[1]));
  const src = s.ACTION.length ? [...early, ...s.ACTION] : s.intro.length && !s.FORMAT.length ? s.intro : [];
  const out = [];
  for (const [t, x] of src) {
    const text = fixCites(x);
    if (t === 'li' && /^\d{1,2}\.\s/.test(text)) out.push({ text: text.replace(MARK, ''), sub: [] });
    else if (t === 'li' && /^([a-z]|\(\d+\))\.?\s/.test(text) && out.length) out[out.length - 1].sub.push(text.replace(MARK, ''));
    else if (t === 'li') out.push({ text: text.replace(/^Line \d+\s*:\s*/, ''), sub: [] });
    else for (const sent of sentences(text)) out.push({ text: sent, sub: [] });
  }
  return out;
}

export function fixCites(s) {
  return modernCite(String(s || '').replace(/AFH 23-123, Vol 2, Pt (\d)/g, 'AFH 23-123 V2 Pt $1'));
}

/* Does this text talk about the given TRIC? */
export function mentionsTric(text, tric) {
  if (!tric) return false;
  return new RegExp(`(^|[^A-Z0-9])${tric.replace(/[^A-Z0-9]/g, '')}([^A-Z0-9]|$)`).test(String(text).toUpperCase());
}

/* Reads what the user typed or pasted.
   - "356", "S036", "f001" (all three digits)      -> that notice
   - "123356 REJ DUE-IN DETAIL NOT LOADED"          -> function 123, reject 356 (App 13 Table 7.2, positions 1-3 and 4-6)
   - "S036 MGT ..."                                 -> alpha notice
   - the input image on the line above gives the TRIC (its first three characters). */
export function readNotice(text) {
  const lines = String(text || '').split(/\r?\n/).map(l => l.replace(/\s+$/, ''));
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].trim();
    const m = l.match(/^(?:(\d{3})(\d{3})|([A-Z]\d{3})|(\d{3}))\s*(REJ|MGT)\b\s*(.*)$/i);
    if (!m) continue;
    const id = (m[2] || m[3] || m[4]).toUpperCase();
    const input = lines.slice(0, i).reverse().find(x => x.trim() && !/^\s*[1-8]?\s*(\d\s+){3,}|^\s*\.{4,}|^\s*1234567890/.test(x) && !/REJECT NOTICES/.test(x));
    const tm = input && input.trim().match(/^([A-Z0-9]{3})/i);
    const after = lines.slice(i + 1).join('\n');
    return {
      id, kind: m[5].toUpperCase(), phrase: m[6].trim(), func: m[1] || '',
      input: input ? input.trim() : '', tric: tm ? tm[1].toUpperCase() : '',
      suspense: /\bSUS\b/.test(after), date: (after.match(/DATE\s+(\d{4,5})/) || [])[1] || '',
    };
  }
  const bare = String(text || '').trim().toUpperCase().match(/^([A-Z]?\d{3})$/);   // a whole number only, so typing "3" does not jump to 003
  if (bare) return { id: bare[1], kind: '', phrase: '', func: '', input: '', tric: '', suspense: false, date: '' };
  return null;
}

/* Finds the entries for a notice; when a number is used twice, the printed phrase picks the right one. */
export function findEntries(entries, notice) {
  if (!notice) return [];
  const hits = entries.filter(e => e.id === notice.id);
  if (hits.length < 2 || !notice.phrase) return hits;
  const p = notice.phrase.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const best = hits.filter(e => p && e.title.toUpperCase().replace(/[^A-Z0-9]/g, '').startsWith(p.slice(0, 12)));
  return best.length ? best : hits;
}

/* Word search over numbers, titles and fix text. Number matches first, then titles, then text. */
export function searchEntries(entries, q, kind) {
  const Q = String(q || '').trim().toUpperCase();
  const pool = kind ? entries.filter(e => e.kind === kind) : entries;
  if (!Q) return pool;
  const words = Q.split(/\s+/).filter(Boolean);
  const scored = [];
  for (const e of pool) {
    let s = -1;
    if (e.id === Q) s = 0;
    else if (e.id.startsWith(Q)) s = 1;
    else {
      const title = `${e.title} ${plainTitle(e.title)}`.toUpperCase();
      if (words.every(w => title.includes(w))) s = 2;
      else if (words.every(w => e._text.includes(w))) s = 3;
    }
    if (s >= 0) scored.push([s, e]);
  }
  return scored.sort((a, b) => a[0] - b[0]).map(x => x[1]);
}

export function prepare(data) {
  const entries = data.entries.map(e => ({ ...e, key: `${e.id}|${e.para}`, _text: `${e.title} ${e.blocks.map(b => (typeof b[1] === 'string' ? b[1] : '')).join(' ')}`.toUpperCase() }));
  return { ...data, entries };
}
