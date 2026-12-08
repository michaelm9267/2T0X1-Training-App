import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import C from './cthCodes.json';
import CTH_SAMPLE from './cthSample';
import CthDecoder from './CthDecoder';
import { itemsToLines } from './pdfLines';
import { discrepancies, openBackorders, openOrders, plainLine, plainSummary, unconfirmedDors, who } from './cthPlain';
import { analyze, bucket, decodeDoc, decodeItem, decodeOther, fmtDate, julian4, julian5, lineMeaning, parseCth } from './cthLogic';

const cth = parseCth(CTH_SAMPLE);

test('reads the dates used on a CTH', () => {
  expect(fmtDate(julian5('26335'))).toBe('01 DEC 2026');
  expect(julian5('26400')).toBeNull();
  expect(fmtDate(julian4('6302', new Date(2026, 11, 7)))).toBe('29 OCT 2026');
  expect(fmtDate(julian4('7339', new Date(2026, 11, 7)))).toBe('05 DEC 2017');
});

test('parses the item record and every transaction line', () => {
  expect(cth.asOf).toEqual(new Date(2026, 11, 7));
  expect(cth.item).toMatchObject({ nsn: '5310009990001', mmac: 'FR', sd: '01', ui: 'EA', ta: 'B', doli: '26200', dolt: '26340', erc: 'XB3', rid: 'F01', cic: 'U', nomen: 'SAMPLE WASHER' });
  expect(cth.rows).toHaveLength(19);
  expect(cth.skipped).toEqual([]);
  expect(cth.rows[7]).toMatchObject({ doc: 'Y5310009990001', other: 'EA   0000004150', fia: '000', ttpc: '4A', tric: 'MVC', qty: 0 });
  expect(cth.rows[0]).toMatchObject({ doc: 'FB999963400002', other: 'J450AP63380009', ttpc: '1V', tric: 'A01' });
});

test('tolerates text whose column spacing was collapsed by copy and paste', () => {
  const squeezed = CTH_SAMPLE.split('\n').map(l => l.replace(/\s+/g, ' ')).join('\n');
  const p = parseCth(squeezed);
  expect(p.rows).toHaveLength(19);
  expect(p.rows[7].doc).toBe('Y5310009990001');
  expect(p.rows[0].other).toBe('J450AP63380009');
});

test('links each delivery confirmation to the line it confirms', () => {
  const rec = cth.rows.find(r => r.ser === '2633500412');
  expect(cth.rows[rec.confirmedBy]).toMatchObject({ tric: '1SI', doc: 'FB999963020011' });
  expect(cth.rows.filter(r => r.tric === '1SI').every(r => r.confirms != null)).toBe(true);
});

test('decodes customer, requisition and file maintenance documents', () => {
  const ref = new Date(2026, 11, 7);
  const cust = decodeDoc(C, 'J450AP63250021', ref);
  expect(cust.kind).toBe('Base customer document');
  expect(cust.parts.map(p => p.value)).toEqual(['J', '450', 'AP', '6325', '0021']);
  expect(cust.parts[0].note).toMatch(/Maintenance/);
  expect(fmtDate(cust.date)).toBe('21 NOV 2026');

  const req = decodeDoc(C, 'FB999963020011', ref);
  expect(req.kind).toBe('Requisition document (DODAAC)');
  expect(req.parts.find(p => p.label === 'Service code').note).toMatch(/Air Force/);

  expect(decodeDoc(C, 'A007PL73390775', ref).parts[1].note).toMatch(/Stock Control/i);
  expect(decodeDoc(C, 'Y5310009990001', ref).kind).toBe('File maintenance: item record');
  expect(decodeDoc(C, 'NOTADOC', ref).kind).toBe('Document');
});

test('explains the requested stock number column', () => {
  expect(decodeOther(C, '5310009990001FR').value).toBe('5310-00-999-0001 FR');
  expect(decodeOther(C, 'EA   0000004150').label).toBe('Unit of issue and unit price');
  expect(decodeOther(C, 'J450AP63380009').label).toBe('Related document');
  expect(decodeOther(C, '')).toBeNull();
});

test('falls back to the TTPC when a TRIC is missing from the table', () => {
  expect(lineMeaning(C, { tric: 'REC', ttpc: '1B' }).fromTtpc).toBe(false);
  const duo = lineMeaning(C, { tric: 'DUO', ttpc: '2D' });
  expect(duo.fromTtpc).toBe(true);
  expect(duo.title).toMatch(/due-out/i);
});

test('decodes the item record line', () => {
  const by = Object.fromEntries(decodeItem(C, cth.item).map(p => [p.label, p]));
  expect(by['Stock number'].value).toBe('5310-00-999-0001');
  expect(by['Federal supply class'].note).toMatch(/Nuts and Washers/i);
  expect(by.ERRCD.note).toMatch(/^Expendable/);
  expect(by.CIIC.note).toMatch(/Unclassified/);
});

test('summarizes receipts, issues and fiscal years', () => {
  const a = analyze(C, cth);
  expect(a.balance).toBe(8);
  expect(a.receipts.map(r => [r.doc, r.qty, r.days])).toEqual([['FB999963020011', 6, 33], ['FB999962310005', 5, 12]]);
  expect(a.avgDays).toBe(23);
  expect(fmtDate(a.receipts[0].confirmed)).toBe('02 DEC 2026');
  expect(a.outs).toEqual([{ tric: 'ISU', n: 5, qty: 9 }]);
  expect(a.years).toEqual([
    { fy: 2027, inN: 1, inQty: 6, outN: 2, outQty: 5 },
    { fy: 2026, inN: 1, inQty: 5, outN: 3, outQty: 4 },
  ]);
  expect(a.unknown).toEqual(['DUO']);
  expect(cth.rows.map(bucket).filter(b => b === 'due')).toHaveLength(4);
});

test('the decoder screen reads a pasted CTH and expands a line', async () => {
  render(<CthDecoder />);
  userEvent.click(screen.getByRole('button', { name: 'Load sample' }));
  expect(await screen.findByRole('heading', { name: /5310-00-999-0001 FR/ })).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('19 transaction lines read');
  const receipts = screen.getByRole('region', { name: 'Receipts' });
  expect(within(receipts).getAllByRole('row')).toHaveLength(3);

  userEvent.click(screen.getByRole('button', { name: /^Signed for/ }));
  const lines = screen.getByRole('region', { name: 'Transactions' });
  expect(within(lines).getAllByRole('button', { name: /^Decode line/ })).toHaveLength(4);

  userEvent.click(screen.getByRole('button', { name: /^Everything/ }));
  userEvent.click(screen.getByRole('button', { name: 'Decode line 2633000218' }));
  expect(screen.getByText('The document number: base customer document')).toBeInTheDocument();
  expect(screen.getByText('This request came from a maintenance shop (org 450, shop AP) on 21 NOV 2026.')).toBeInTheDocument();
  expect(screen.getByText('Issued 2 units to a maintenance shop (org 450, shop AP). 2 left on the shelf.', { selector: 'p', exact: false })).toHaveTextContent(/^In plain English:/);
  expect(screen.getByRole('region', { name: 'In plain English' })).toHaveTextContent('Still on the way: 10 units ordered');
  expect(screen.getByText('Confirmed by')).toBeInTheDocument();

  userEvent.click(screen.getByRole('button', { name: 'Clear' }));
  expect(screen.queryByRole('heading', { name: 'Receipts' })).not.toBeInTheDocument();
});

test('rebuilds PDF text lines from positioned text', () => {
  const at = (s, x, y, w = s.length * 6) => ({ str: s, transform: [10, 0, 0, 10, x, y], width: w });
  const lines = itemsToLines([
    at('781', 200, 700), at('FB500062810039', 10, 700), at('1B REC', 230, 700.5),
    at('2634105141', 400, 700), at('Document Nbr', 10, 712), at('0039', 84, 690), at('FB50006281', 10, 690, 74),
  ]);
  expect(lines).toEqual(['Document Nbr', 'FB500062810039 781 1B REC 2634105141', 'FB500062810039']);
});

test('says what each line did in plain English', () => {
  const line = ser => plainLine(C, cth.rows.find(r => r.ser === ser), cth.rows);
  expect(who('J450AP63250021')).toBe('a maintenance shop (org 450, shop AP)');
  expect(line('2633500412')).toBe('6 units arrived and went into stock. 8 left on the shelf.');
  expect(line('2633000218')).toBe('Issued 2 units to a maintenance shop (org 450, shop AP). 2 left on the shelf.');
  expect(line('2633601002')).toBe('Delivery was signed for electronically. This confirms the receipt of 6 units on 01 DEC 2026.');
  expect(line('2634000051')).toMatch(/^Ordered 10 units from the supply source.*back order J450AP63380009/);
  expect(line('2634000050')).toMatch(/back-ordered/);
  expect(line('2633500411')).toBe('Closed the order for 6 units: it is no longer due in because it arrived.');
  expect(line('2632500301')).toMatch(/No parts moved/);
});

test('tells the story of the whole history', () => {
  const asOf = cth.asOf;
  expect(openOrders(cth, asOf).map(o => [o.doc, o.qty, o.forDoc])).toEqual([['FB999963400002', 10, 'J450AP63380009']]);
  expect(openBackorders(cth).map(b => [b.doc, b.qty])).toEqual([['J450AP63380009', 10]]);
  const story = plainSummary(C, cth, analyze(C, cth), asOf).join('\n');
  expect(story).toMatch(/expendable item/);
  expect(story).toMatch(/8 were on the shelf/);
  expect(story).toMatch(/Orders took 23 days on average/);
  expect(story).toMatch(/Still on the way: 10 units ordered/);
  expect(story).toMatch(/In the last 12 months, customers were issued 9 units across 5 issues/);
});

test('flags discrepant receipts and due-out releases with no delivery confirmation', () => {
  const text = `TRANSACTION HISTORY DATA
 Document Nbr   Requested SN   FIA TT DIC A-Qty  E-Bal  DOLT        Tr-Ser-Nbr
J450AP63300001                 000 4Y 1SI 000001 000502             2634000601
J450AP63300001 5310009990001FR 000 1A DOR 000001 000000 26335       2634000502
X450AP63300002 5310009990001FR 000 1A DOR 000002 000001 26330       2633500300
FB999963200005                 000 9X REC 000001 000003 26330       2633000200
FB999963200005                 000 8A REC 000001 000003 26330       2633000199`;
  const t = parseCth(text);
  expect(unconfirmedDors(t).map(r => r.doc)).toEqual(['X450AP63300002']);
  expect(discrepancies(t).map(r => r.ttpc)).toEqual(['9X', '8A']);
  expect(plainLine(C, t.rows[3], t.rows)).toMatch(/did not match the quantity shipped.*supply discrepancy report \(SDR\)/);
  const s = plainSummary(C, t, analyze(C, t), new Date(2026, 11, 7)).join('\n');
  expect(s).toMatch(/2 lines show a receipt discrepancy \(9X, 8A\)/);
  expect(s).toMatch(/No electronic delivery confirmation \(1SI\) shows for this due-out release: 2 units to a maintenance shop on a rush order \(org 450, shop AP\) on 01 DEC 2026.*para A9.5.1.2/);
});
