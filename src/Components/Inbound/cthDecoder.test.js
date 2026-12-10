import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import C from './cthCodes.json';
import CTH_SAMPLE from './cthSample';
import CthDecoder from './CthDecoder';
import AcronymTooltip from '../Glossary/AcronymTooltip';
import { itemsToLines } from './pdfLines';
import { discrepancies, openBackorders, openOrders, plainLine, plainSummary, unconfirmedDors, who } from './cthPlain';
import { chainFor, chainStory } from './cthChain';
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
  expect(decodeOther(C, '5310009990001FR', cth.item).note).toBe('The same stock number this CTH is for.');
  const other = decodeOther(C, '5310009990002', cth.item);
  expect(other.label).toBe('Ordered under stock number');
  expect(other.note).toBe('The requisition was ordered under 5310-00-999-0002, but it was processed under 5310-00-999-0001, the stock number this CTH is for.');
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

test('reads a paste that puts every field on its own line', () => {
  const stacked = [
    'PAGING  / 862 F10=Explanation   CTH review as of: 10/DEC/2026',
    '                           CURRENT ITEM-RECORD DATA',
    ' STOCK NUMBER   SD UI  ISG  TA   DOLI   DOLT  ERC FZ RID CIC NOMENCLATURE',
    '1650004208432   01 EA   A    B  26099  26343  XD2    FHZ  U  VALVE   204-83518-1             ',
    ' ',
    'Transaction History Data',
    'The TTPC definitions are taken from AFH23-123 V1, Table 2.112. Type Transaction Phrase and Code (TTPC)',
    'FB48636304P063', 'R920RW63430347', '781', '1B', 'REC', '000001', '000000', '26343', '2634305210',
    'FB48636304P063', '000', '1U', 'REC', '000001', '000000', '26304', '2634305209',
    'Y1650004208432', 'EA 0003558843', '000', '4A', 'MVC', '000000', '000000', '26280', '2628100012',
    'Y 02A033D007', '02A033D007', '000', '6I', 'FCS', '000002', '000002', '26156', '2615602689',
    'FB50006015B017', '000', '4Y', '1SI', '000001', '700326', '2602801790',
    'FB50006015B017', '781', '1B', 'REC', '000001', '000002', '26027', '2602700326',
    'Y 716500042084', '000', '4R', 'FRR', '000000', '000000', '25226', '2522603190',
    'J679RF02908500', '4', '000', '2O', 'DOC', '000001', '000000', '20290', '2029000827',
    'FB5000', 'J679RF029085002', '000', '5P', 'DIT', '000001', '000001', '20290', '2029000824',
  ].join('\n');
  const p = parseCth(stacked);
  expect(p.asOf).toEqual(new Date(2026, 11, 10));
  expect(p.item).toMatchObject({ nsn: '1650004208432', ui: 'EA', erc: 'XD2', nomen: 'VALVE 204-83518-1' });
  expect(p.skipped).toEqual([]);
  expect(p.rows).toHaveLength(9);
  expect(p.rows[0]).toMatchObject({ doc: 'FB48636304P063', other: 'R920RW63430347', fia: '781', ttpc: '1B', tric: 'REC', qty: 1, bal: '000000', dolt: '26343', ser: '2634305210' });
  expect(p.rows[1]).toMatchObject({ doc: 'FB48636304P063', other: '', ttpc: '1U' });
  expect(p.rows[2]).toMatchObject({ doc: 'Y1650004208432', other: 'EA 0003558843', tric: 'MVC' });
  expect(p.rows[3]).toMatchObject({ doc: 'Y 02A033D007', other: '02A033D007', tric: 'FCS' });
  expect(p.rows[4]).toMatchObject({ doc: 'FB50006015B017', tric: '1SI', bal: '700326', dolt: '' });
  expect(p.rows[4].confirms).toBe(5);
  expect(p.rows[6]).toMatchObject({ doc: 'Y 716500042084', other: '', tric: 'FRR' });
  expect(p.rows[7]).toMatchObject({ doc: 'J679RF02908500', other: '4', tric: 'DOC' });
  expect(p.rows[8]).toMatchObject({ doc: 'FB5000', other: 'J679RF029085002', tric: 'DIT' });
});

test('explains the TRIC and TTPC on each transaction when pointed at or focused', async () => {
  render(<><CthDecoder /><AcronymTooltip /></>);
  userEvent.click(screen.getByRole('button', { name: 'Load sample' }));
  const region = await screen.findByRole('region', { name: 'Transactions' });
  const lines = within(region).getByRole('table');
  const ttpc = within(lines).getAllByText('1B', { selector: 'code' })[0];
  expect(ttpc).toHaveAttribute('data-code-meaning', 'Increase item record/unserviceable detail (+ITEM RECORD)');
  fireEvent.focusIn(ttpc);
  expect(screen.getByRole('tooltip')).toHaveTextContent('Increase item record/unserviceable detail');
  const tric = within(lines).getAllByText('REC', { selector: 'code' })[0];
  expect(tric.dataset.codeMeaning).toMatch(/Receipt/);
});

test('filters the transactions by several TRICs and TTPCs and a date range', async () => {
  render(<CthDecoder />);
  userEvent.click(screen.getByRole('button', { name: 'Load sample' }));
  const lines = await screen.findByRole('region', { name: 'Transactions' });
  const count = () => within(lines).getAllByRole('button', { name: /^Decode line/ }).length;
  expect(count()).toBe(19);

  const tric = within(lines).getByRole('group', { name: 'TRIC' });
  userEvent.click(within(tric).getByRole('checkbox', { name: /^REC/ }));
  const recs = cth.rows.filter(r => r.tric === 'REC');
  expect(count()).toBe(recs.length);
  userEvent.click(within(tric).getByRole('checkbox', { name: /^1SI/ }));
  const recOr1si = cth.rows.filter(r => r.tric === 'REC' || r.tric === '1SI');
  expect(count()).toBe(recOr1si.length);
  expect(screen.getByText('REC, 1SI')).toBeInTheDocument();

  const ttpc = within(lines).getByRole('group', { name: 'TTPC' });
  userEvent.click(within(ttpc).getByRole('checkbox', { name: /^1B/ }));
  userEvent.click(within(ttpc).getByRole('checkbox', { name: /^4Y/ }));
  expect(count()).toBe(recOr1si.filter(r => ['1B', '4Y'].includes(r.ttpc)).length);
  expect(within(lines).getByText(`Showing ${count()} of 19`)).toBeInTheDocument();

  userEvent.click(within(lines).getByRole('button', { name: 'Clear field filters' }));
  expect(count()).toBe(19);

  const day = cth.rows[0].date;
  const iso = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
  fireEvent.change(within(lines).getByLabelText('From'), { target: { value: iso } });
  fireEvent.change(within(lines).getByLabelText('To'), { target: { value: iso } });
  expect(count()).toBe(cth.rows.filter(r => r.date && r.date.getTime() === day.getTime()).length);
});

describe('processing chains', () => {
  const stacked = rows => rows.map(r => r.join('\n')).join('\n');
  // A made-up history in the one-field-per-line layout. A receipt is released straight to a kit on the next TR number;
  // a shop's issue and later turn-in share a document, and the shipment of the broken unit carries the turn-in's reference.
  const chainCth = parseCth(stacked([
    ['5310009990001   01 EA        B  26200  26340  XD2    F01  U  SAMPLE VALVE'],
    ['FB999963400010', '000', '5U', 'SSC', '000000', '000000', '26341', '2634100500'],
    ['FB999963400010', 'R920RW63400090', '574', '3S', 'SHP', '000001', '000000', '26340', '2634000091'],
    ['C450GF63200011', 'R920RW63400090', '999', '1B', 'TIN', '000001', '000001', '26340', '2634000090'],
    ['C450GF63200011', '999', '2O', 'TIN', '000001', '000000', '26340', '2634000089'],
    ['Y5310009990001', 'EA 0000004150', '000', '4A', 'MVC', '000000', '000000', '26330', '2633000300'],
    ['C450GF63200011', '000', '2P', 'MSI', '000001', '000001', '26320', '2632000212'],
    ['C450GF63200011', '999', '1A', 'MSI', '000001', '000000', '26320', '2632000210'],
    ['U311WX63000077', '5310009990002', '000', '4Y', '1SI', '000001', '000101', '2630100400'],
    ['U311WX63000077', '5310009990002', '000', '1A', 'DOR', '000001', '000000', '26300', '2630000101'],
    ['FB999962900012', '5310009990002', '781', '1B', 'REC', '000001', '000001', '26300', '2630000100'],
    ['FB999962900012', '000', '1U', 'REC', '000001', '000000', '26300', '2630000099'],
    ['FB999962900013', '000', '1V', 'A01', '000001', '000001', '26290', '2629000061'],
    ['FB999962900012', '000', '1V', 'A01', '000001', '000001', '26290', '2629000060'],
  ]));
  const at = ser => chainCth.rows.find(r => r.ser === ser).i;
  const sers = ch => ch.steps.map(x => x.r.ser);

  test('follows a receipt into the release it triggered on the next TR number', () => {
    const ch = chainFor(chainCth.rows, at('2630000100'));
    expect(sers(ch)).toEqual(['2629000060', '2630000099', '2630000100', '2630000101', '2630100400']);
    expect(ch.steps.find(x => x.r.ser === '2630000101').why).toBe('Posted right after TR 2630000100 in the same run');
    const story = chainStory(C, ch, chainCth.rows, chainCth.item);
    expect(story.join(' ')).toMatch(/TR 2630000100 \(REC\) led straight into TR 2630000101 \(DOR\)/);
    expect(story.join(' ')).toContain('Documents FB999962900012 and U311WX63000077 were ordered under NSN 5310-00-999-0002, but processed under NSN 5310-00-999-0001, the stock number this CTH is for.');
    expect(story[story.length - 1]).toBe('Nothing in this chain is still open.');
  });

  test('keeps a batch of separate requisitions apart', () => {
    expect(sers(chainFor(chainCth.rows, at('2629000061')))).toEqual(['2629000061']);
  });

  test('ties an issue, its turn-in and the depot shipment together through the shared reference', () => {
    const ch = chainFor(chainCth.rows, at('2632000210'));
    expect(sers(ch)).toEqual(['2632000210', '2632000212', '2634000089', '2634000090', '2634000091', '2634100500']);
    expect(ch.steps.find(x => x.r.ser === '2634000091').why).toMatch(/Shares reference R920RW63400090|right after/);
    expect(chainStory(C, ch, chainCth.rows, chainCth.item).join(' ')).toMatch(/to contract maintenance \(org 450, shop GF\); depot repair/);
  });

  test('treats record upkeep on its own', () => {
    const ch = chainFor(chainCth.rows, at('2633000300'));
    expect(ch.upkeep).toBe(true);
    expect(chainStory(C, ch, chainCth.rows, chainCth.item)[0]).toMatch(/^This is record upkeep, not a part moving/);
  });

  test('opens the chain window from a document number', async () => {
    render(<CthDecoder />);
    userEvent.click(screen.getByRole('button', { name: 'Load sample' }));
    userEvent.click(await screen.findByRole('button', { name: 'Show the chain for document FB999963020011, TR 2633500412' }));
    const dialog = screen.getByRole('dialog', { name: /Processing chain for FB999963020011/ });
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(4);
    expect(within(dialog).getByText(/took 33 days to arrive/)).toBeInTheDocument();
    userEvent.click(within(dialog).getByRole('button', { name: 'Close the chain' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
