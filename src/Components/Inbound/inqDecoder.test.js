import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import C from './cthCodes.json';
import I from './inqCodes.json';
import InqDecoder from './InqDecoder';
import InboundCenter from './InboundCenter';
import { fmtDate } from './cthLogic';
import { FIELDS, julian7 } from './inqFields';
import { checkRetrieval, decodeHeader, explainField, explainNotice, whatCameBack, inqSummary, parseInq, retrieval, splitFields } from './inqLogic';
import INQ_SAMPLE from './inqSample';

const inq = parseInq(INQ_SAMPLE);
const asOf = new Date(2026, 11, 7);
const rec = id => inq.records.find(r => r.id === id);

test('splits KEY: value text, including blank values and values with spaces', () => {
  expect(splitFields('NOUN-1-19: ADAPTER,STRAIGHT,TU   NOUN-20-32:      RID: SMS')).toEqual([
    { key: 'NOUN-1-19', value: 'ADAPTER,STRAIGHT,TU' }, { key: 'NOUN-20-32', value: '' }, { key: 'RID', value: 'SMS' },
  ]);
  expect(splitFields('MGR-DESIG-CD:        JCS PROJECT:          AFTO-FORM-95-CD:').map(f => f.key)).toEqual(['MGR-DESIG-CD', 'JCS PROJECT', 'AFTO-FORM-95-CD']);
  expect(splitFields('TAC: B FRZ-CD: DOLT: 2026341')).toEqual([{ key: 'TAC', value: 'B' }, { key: 'FRZ-CD', value: '' }, { key: 'DOLT', value: '2026341' }]);
});

test('reads seven-digit ordinal dates', () => {
  expect(fmtDate(julian7('2026341'))).toBe('07 DEC 2026');
  expect(julian7('0')).toBeNull();
  expect(julian7('2026400')).toBeNull();
});

test('splits the printout into records, across page breaks', () => {
  expect(inq.records.map(r => r.id)).toEqual(['101', '022', '213', '202', '208', '224', '207', '216', '216']);
  expect(inq.ended).toBe(true);
  expect(inq.skipped).toEqual([]);
  expect(rec('101').get('SER/BAL')).toBe('8');
  expect(rec('101').get('NOUN-1-19')).toBe('SAMPLE WASHER');
  expect(rec('101').fields).toHaveLength(96);
  // The first special level's fields carry on after the INQUIRY page break.
  expect(inq.records[7].get('LVL-JUST-CD')).toBe('0');
  expect(inq.records[7].get('DOCUMENT-NBR')).toBe('A007SC61500012');
  // So do the shipment suspense fields.
  expect(rec('224').get('ORIG-TRIC')).toBe('TRM');
});

test('every field on the sample has a definition', () => {
  const missing = inq.records.flatMap(r => r.fields.filter(f => !explainField(C, I, r, f.key, f.value, asOf).known).map(f => `${r.id}:${f.key}`));
  expect(missing).toEqual([]);
  expect(Object.keys(FIELDS).length).toBeGreaterThan(150);
});

test('decodes what was asked on the first line', () => {
  const by = Object.fromEntries(decodeHeader(C, I, inq.header).map(p => [p.label, p]));
  expect(by['Stock number'].value).toBe('5310-00-999-0001 FR');
  expect(by['System designator'].value).toBe('01');
  expect(by['Retrieval codes'].value).toBe('1ALL');
  expect(by['Org / shop or reference data'].value).toBe('FB9999');
  expect(by['Processing stamp'].note).toMatch(/^Run 07 DEC 2026, serial 00417/);
  expect(retrieval(I, '156ALL').map(c => c.code)).toEqual(['ALL', '1', '5', '6']);
  expect(retrieval(I, 'Q?')).toEqual([]);
});

test('explains codes from the regulation tables', () => {
  const note = (id, key) => explainField(C, I, rec(id), key, rec(id).get(key), asOf).note;
  expect(note('101', 'ERRC')).toMatch(/^Expendable/);
  expect(note('101', 'BUD-CD')).toMatch(/General Support/);
  expect(note('101', 'CARGO-TYPE')).toMatch(/GENERAL CARGO/);
  expect(note('101', 'QUP')).toBe('1 per pack');
  expect(note('101', 'DOLT')).toBe('06 DEC 2026');
  expect(note('213', 'DOCUMENT-NBR')).toBe('Dated 29 OCT 2026, serial 0011');
  expect(note('213', 'ADVISE-CD')).toMatch(/^Do not substitute/);
  expect(note('202', 'DEMAND-CD')).toMatch(/^Recurring/);
  expect(note('208', 'EST-SHIP-DTE')).toBe('14 DEC 2026');
  expect(note('224', 'MODE-CD')).toMatch(/^Local delivery/);
  expect(note('224', 'ORIG-TTPC')).toMatch(/transfer to DLADS/);
  expect(note('224', 'TRANS-DATA')).toBe('Function 920; processed 26 NOV 2026, serial 00123');
  expect(note('207', 'DOCUMENT-NBR')).toBe('Org 450, shop AP; last demand 21 NOV 2026; set up 14 JUL 2026');
  expect(note('207', 'DOLR')).toBe('01 DEC 2026');
  const level = inq.records[7];
  expect(explainField(C, I, level, 'SRD', 'GAE', asOf).note).toMatch(/GROUPED INSPECTION/);
  expect(explainField(C, I, level, 'DOCUMENT-NBR', level.get('DOCUMENT-NBR'), asOf).note).toMatch(/^Activity A \(special level\), org 007 \(Stock Control Section\), shop SC, loaded 30 MAY 2026, serial 0012$/);
  expect(explainField(C, I, level, 'LVL-DIR-CD', 'D', asOf).note).toBe('USAF');
  expect(explainField(C, I, inq.records[8], 'APL-SRAN-TSK', 'COLTCM00002', asOf).note).toBe('COLT level; reorder point 2');
});

test('sums the printout up in plain English', () => {
  const s = inqSummary(C, I, inq, asOf).join('\n');
  expect(s).toMatch(/SAMPLE WASHER \(5310-00-999-0001 FR\) is an expendable item/);
  expect(s).toMatch(/8 serviceable units are on the shelf at warehouse location 01A001A001/);
  expect(s).toMatch(/Customer demands: 2 this period, 2 in the past 6 months, 1 from 7 to 12 months ago/);
  expect(s).toMatch(/Received 6 on requisition 63020011, ordered 29 OCT 2026, worth \$249.00, but the bill has not posted yet/);
  expect(s).toMatch(/Still due in: 10 on requisition 63400002, ordered 06 DEC 2026, priority 05 from SMS. It will fill a customer back order \(due-out 63380009\)/);
  expect(s).toMatch(/Latest status on requisition 63400002: BA, item being processed for release and shipment/);
  expect(s).toMatch(/Shipped 1 on 26 NOV 2026 in condition H \(unserviceable \(condemned\)\) by local delivery, TCN FB999963300007. It was a transfer to DLA Disposition Services/);
  expect(s).toMatch(/Bench stock watch: org 450, shop AP has 4 recorded demands for this item, last on 21 NOV 2026/);
  expect(s).toMatch(/2 special levels .* authorizing 3 in total: 1 directed by USAF, 1 directed by AFMC/);
});

test('the decoder screen reads a printout and builds retrieval codes', async () => {
  render(<InqDecoder />);
  userEvent.click(await screen.findByText('How to run an INQSN'));
  expect(screen.getByRole('status')).toHaveTextContent('1ALL');
  userEvent.click(screen.getByRole('checkbox', { name: /^I Due-in details/ }));
  expect(screen.getByRole('status')).toHaveTextContent('1I');

  userEvent.click(screen.getByRole('button', { name: 'Load sample' }));
  expect(screen.getByText('9 records read')).toBeInTheDocument();
  const story = screen.getByRole('region', { name: 'In plain English' });
  expect(story).toHaveTextContent('8 serviceable units are on the shelf');
  const ship = screen.getByRole('region', { name: 'For shipping' });
  expect(within(ship).getByText('NMFC')).toBeInTheDocument();
  const levels = screen.getByRole('region', { name: /Special Level Detail/ });
  expect(within(levels).getAllByRole('row')).toHaveLength(3);
  userEvent.click(within(levels).getByRole('button', { name: 'Show every field for A007PL62990251' }));
  expect(within(levels).getByText('COLT level; reorder point 2')).toBeInTheDocument();
});

const S036 = `S036 MGT INPUT FORMAT ERROR            5310009990001FR01  1245ALL
INVALID RETRIEVAL CODE SSG USE 0200-1080`;

test('checks which retrieval codes can go together', () => {
  const errors = (s, o) => checkRetrieval(I, s, o).filter(p => p.level === 'error').map(p => p.text);
  expect(errors('156ALL', { sd: '01' })).toEqual([]);
  expect(errors('1245ALL', { sd: '01' })).toEqual([expect.stringMatching(/^Codes 1 and 2 cannot be used together/)]);
  expect(errors('145ALL', { sd: '01' })).toEqual([]);
  expect(errors('14', { sd: '' })).toEqual([expect.stringMatching(/needs a system designator/)]);
  expect(errors('14', { sd: '01', flag: 'R' })).toEqual([expect.stringMatching(/Releveling data/)]);
  expect(errors('11ALLALL')).toEqual([expect.stringMatching(/^ALL, 1 are entered more than once/)]);
  expect(errors('1U?')).toEqual([expect.stringMatching(/^U, \? are not retrieval codes/)]);
  expect(errors('1IOLSRBCDEFGHJKMPTV')).toEqual([expect.stringMatching(/the box holds 18/)]);
  expect(checkRetrieval(I, '1ALLI').map(p => p.level)).toEqual(['warn']);
});

test('reads an S036 error notice and says why the codes were rejected', () => {
  const bad = parseInq(S036);
  expect(bad.records).toEqual([]);
  expect(bad.skipped).toEqual([]);
  expect(bad.notices).toEqual([{ code: 'S036', kind: 'MGT', title: 'INPUT FORMAT ERROR', echo: ['5310009990001FR01', '1245ALL'], detail: ['INVALID RETRIEVAL CODE SSG USE 0200-1080'], after: 0 }]);
  const x = explainNotice(I, bad.notices[0]);
  expect(x.lines.join(' ')).toMatch(/inquiry was not run/);
  expect(x.lines.join(' ')).toMatch(/"INVALID RETRIEVAL CODE" is the reason/);
  expect(x.code).toBe('1245ALL');
  expect(x.problems.map(p => p.text)).toEqual([expect.stringMatching(/^Codes 1 and 2/)]);
  // The header of a normal printout flags the same problem.
  const by = Object.fromEntries(decodeHeader(C, I, parseInq('INQSN5310009990001FR01  1245ALL   FB9999').header).map(p => [p.label, p]));
  expect(by['Retrieval codes'].problems).toHaveLength(1);
  expect(Object.fromEntries(decodeHeader(C, I, inq.header).map(p => [p.label, p]))['Retrieval codes'].problems).toEqual([]);
});

test('the builder keeps 1 and 2 apart, and the screen explains an S036 notice', () => {
  render(<InqDecoder />);
  return screen.findByText('How to run an INQSN').then(async summary => {
    userEvent.click(summary);
    userEvent.click(screen.getByRole('checkbox', { name: /^2 / }));
    expect(screen.getByRole('checkbox', { name: /^1 / })).not.toBeChecked();
    expect(screen.getByRole('status')).toHaveTextContent('2ALL');
    userEvent.paste(screen.getByLabelText('INQSN output'), S036);
    const card = await screen.findByRole('region', { name: /S036 MGT INPUT FORMAT ERROR/ });
    expect(within(card).getByText(/Codes 1 and 2 cannot be used together/)).toBeInTheDocument();
    expect(screen.getByText(/returned an error notice instead of records/)).toBeInTheDocument();
  });
});

test('says what each retrieval code returned, and why some returned nothing', () => {
  const short = parseInq(`INQSN5310009990001FR01  456HIJ                 FB9999                92634200001
ITEM RECORD (101)                 WHSE-LOC: 01A001A001
STK-NBR: 5310009990001FR    SD: 01    UI: EA    SER/BAL: 8
NOUN-20-32:                  RID: SMS    ERRC: XB3    AP-CD:       CIC: U
ISG-NBR:         RELAT-CD:      CALC-KEY: 010**09990001    BUD-CD: 9
COST-RECORD (022)                      STK-NBR = 5310009990001FR
LRC: $0.00              FILLER-1: 08              FILLER-2: $40.75

S032 MGT NO TRANS HISTORY BUILT   5310009990001  01
          ******  END OF INQUIRY  ******`);
  expect(short.records.map(r => r.id)).toEqual(['101', '022']);
  expect(short.skipped).toEqual([]);
  const back = Object.fromEntries(whatCameBack(I, short).map(r => [r.code, r]));
  expect(Object.keys(back)).toEqual(['4', '5', '6', 'H', 'I', 'J']);
  expect(back['4'].why).toMatch(/^S032: no transaction history/);
  expect(back['5'].why).toMatch(/expendable item \(ERRC XB3\)/);
  expect(back['6'].why).toMatch(/^ISG-NBR is blank/);
  expect(back.I.why).toMatch(/ended right after the S032 notice/);
  expect(explainNotice(I, short.notices[0]).lines[0]).toMatch(/^No transaction history was found/);
  // A full printout: ALL returned the details, nothing ended early.
  const full = Object.fromEntries(whatCameBack(I, inq).map(r => [r.code, r]));
  expect(full['1'].got).toBe(1);
  expect(full.ALL.got).toBe(7);
});

test('the Inbound tab switches between the two decoders', () => {
  render(<InboundCenter />);
  userEvent.click(screen.getByRole('button', { name: 'Supply Tools' }));
  expect(screen.getByRole('heading', { name: 'CTH Decoder' })).toBeInTheDocument();
  userEvent.click(screen.getByRole('button', { name: /INQSN Decoder/ }));
  expect(screen.getByRole('heading', { name: 'INQSN Decoder' })).toBeInTheDocument();
});
