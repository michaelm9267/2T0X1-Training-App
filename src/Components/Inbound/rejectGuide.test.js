import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import raw from './rejects.json';
import R from './receiptCodes.json';
import RejectGuide from './RejectGuide';
import {
  findEntries, mentionsTric, plainTitle, prepare, rangeOf, readNotice, searchEntries, sentences, steps, whoFixes,
} from './rejectLogic';

const D = prepare(raw);
const get = id => D.entries.find(e => e.id === id);

test('the list covers every series in App 13 Chapter 7', () => {
  expect(D.entries.length).toBeGreaterThan(1500);
  for (const id of ['000', '001', '356', '999', 'F001', 'I001', 'R001', 'S001', 'S036', 'P003']) expect(get(id)).toBeTruthy();
  expect(D.entries.every(e => e.id && e.title && (e.kind === 'REJ' || e.kind === 'MGT') && e.para.startsWith('7.') && e.page > 0)).toBe(true);
  // every common receipt reject in DAFI Table A9.8 has its handbook entry
  for (const r of R.rejects) expect(get(r[0])).toBeTruthy();
});

test('reads a pasted reject notice: function number, reject number, TRIC and suspense flag', () => {
  const n = readNotice('REC FB48775123 0001 ...\n\n123356 REJ DUE-IN DETAIL NOT LOADED\nDATE 5340 TIME 1012:33 SUS');
  expect(n).toMatchObject({ id: '356', kind: 'REJ', func: '123', tric: 'REC', suspense: true, phrase: 'DUE-IN DETAIL NOT LOADED' });
  expect(readNotice('S036 MGT INPUT FORMAT ERROR')).toMatchObject({ id: 'S036', kind: 'MGT' });
  expect(readNotice('f001')).toMatchObject({ id: 'F001' });
  expect(readNotice('35')).toBeNull();
  expect(readNotice('due in')).toBeNull();
});

test('a number used twice is picked by the printed words', () => {
  const twice = D.entries.filter(e => e.id === '150');
  expect(twice.length).toBe(2);
  const one = findEntries(D.entries, readNotice(`123150 REJ ${twice[1].title}`));
  expect(one).toEqual([twice[1]]);
});

test('turns the handbook text into steps', () => {
  expect(steps(get('101')).map(s => s.text)).toEqual([
    'Load an item record with the basic stock number before loading the dash stock number.',
    'See Ch 8 for item load input format.',
    'Load the basic item record and reprocess this input.',
  ]);
  const s204 = steps(get('204'));
  expect(s204[0].sub).toContain('No assets are required on the gaining detail record.');
  // item 1 printed before the ACTION: label still counts
  expect(steps(get('279'))[0].text).toMatch(/^If the ISU request is for an asset from routing identifier codes JNN/);
  expect(steps(get('384')).some(s => /TEX code U/.test(s.text))).toBe(true);
  expect(sentences('See AFMAN 23-122, Sec. 5C, for this. Then reinput.')).toEqual(['See AFMAN 23-122, Sec. 5C, for this.', 'Then reinput.']);
});

test('plain-English titles, offices and number ranges', () => {
  expect(plainTitle('MUST HAVE BASIC STK NR LOADED PRIOR TO LOADING DASH S/N')).toBe('Must have basic stock number loaded prior to loading dash stock number');
  expect(plainTitle('SUB RECEIPT - ITEM RECORDS CONTAIN INCOMPATIBLE FSC')).toMatch(/incompatible FSC$/);
  expect(whoFixes(get('356'))[0].text).toMatch(/Whoever input the transaction/);
  expect(whoFixes(get('101'))[0]).toEqual({ code: 'LGSCD', text: 'LRS Customer Service.' });
  expect(whoFixes(get('317'))[0].text).toMatch(/AFMC SCM-R Stock Control/);
  expect(rangeOf('356')).toMatch(/receipts/);
  expect(rangeOf('S036')).toMatch(/^S-series/);
  expect(mentionsTric('For TRIC 1BS, only label codes', '1BS')).toBe(true);
  expect(mentionsTric('For TRIC 1BSX', '1BS')).toBe(false);
});

test('word search ranks numbers, then titles, then text', () => {
  expect(searchEntries(D.entries, 'due-in detail not loaded')[0].id).toBe('356');
  expect(searchEntries(D.entries, '35').every(e => e.id.startsWith('35'))).toBe(false);
  expect(searchEntries(D.entries, '35')[0].id.startsWith('35')).toBe(true);
  expect(searchEntries(D.entries, '', 'MGT').every(e => e.kind === 'MGT')).toBe(true);
});

test('pasting a notice opens its fix, with the TRIC marked', async () => {
  render(<RejectGuide />);
  expect(await screen.findByRole('heading', { name: 'Reject Guide' })).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Common at Inbound' })).toBeInTheDocument();

  userEvent.type(screen.getByRole('textbox', { name: 'Reject number, words, or the whole notice' }), 'FOR xx{enter}123110 REJ INVALID INPUT - SEE CHAP 7');
  const card = screen.getByRole('region', { name: '110 REJ' });
  expect(within(card).getByText(/Your input did NOT process/)).toBeInTheDocument();
  expect(within(card).getByText(/so the transaction that rejected was a/)).toBeInTheDocument();
  expect(within(card).getByRole('heading', { name: 'How to fix it' })).toBeInTheDocument();
  expect(within(card).getAllByText('Your TRIC FOR').length).toBeGreaterThan(0);
  expect(within(card).getByText(/para 7\.29\.1\.109, page 871/)).toBeInTheDocument();
});

test('picks a common Inbound reject and shows the quick fix', async () => {
  render(<RejectGuide />);
  userEvent.click(await screen.findByRole('button', { name: /^356 Due-in detail not loaded/ }));
  const card = screen.getByRole('region', { name: '356 REJ' });
  expect(within(card).getByRole('heading', { name: 'Quick fix at Inbound Cargo' })).toBeInTheDocument();
  expect(within(card).getByText(/serial 9900-9999/)).toBeInTheDocument();
  userEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByRole('region', { name: 'Common at Inbound' })).toBeInTheDocument();
});

test('searches by words and filters to management notices', async () => {
  render(<RejectGuide />);
  const box = await screen.findByRole('textbox', { name: 'Reject number, words, or the whole notice' });
  userEvent.type(box, 'item record frozen');
  const list = screen.getByRole('region', { name: 'Matching notices' });
  expect(within(list).getAllByRole('button').length).toBeGreaterThan(0);
  userEvent.click(screen.getByRole('button', { name: 'Management notices' }));
  expect(within(screen.getByRole('region', { name: 'Matching notices' })).queryAllByText('REJ', { exact: false }).filter(n => /\bREJ$/.test(n.textContent)).length).toBe(0);
});
