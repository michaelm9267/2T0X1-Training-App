import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import C from './cthCodes.json';
import I from './inqCodes.json';
import R from './receiptCodes.json';
import CodeLookup, { CATALOG, cite, search } from './CodeLookup';
import { modernCite } from './sources';
import AcronymTooltip from '../Glossary/AcronymTooltip';

test('every table has rows and a source', () => {
  for (const t of CATALOG) {
    const rows = t.rows({ C, I, R });
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every(r => r[0] && r[1])).toBe(true);
    expect(cite(t, C, I, R)).not.toBe('');
  }
});

test('search puts exact codes first, then prefixes, then words', () => {
  const rows = [['BBX', 'prefix'], ['XX', 'mentions bb here'], ['BB', 'exact'], ['ZZ', 'nothing']];
  expect(search(rows, 'bb').map(r => r[0])).toEqual(['BB', 'BBX', 'XX']);
});

test('finds a code across every table and opens a table', async () => {
  render(<CodeLookup />);
  expect(await screen.findByRole('heading', { name: 'Code Lookup' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Supply status codes/ })).toBeInTheDocument();

  userEvent.type(screen.getByRole('searchbox', { name: 'Search codes and meanings' }), 'A22');
  const srd = screen.getByRole('region', { name: 'Standard reporting designators (SRD)' });
  expect(within(srd).getByText('F-22A ACFT')).toBeInTheDocument();

  userEvent.clear(screen.getByRole('searchbox', { name: 'Search codes and meanings' }));
  userEvent.selectOptions(screen.getByRole('combobox', { name: 'Table' }), 'ttpc');
  const ttpc = screen.getByRole('region', { name: 'TTPC (TT)' });
  expect(within(ttpc).getByText('Increase item record/unserviceable detail')).toBeInTheDocument();
  expect(within(ttpc).getByText(/^Source: AFH23-123 V1, Table 2.112/)).toBeInTheDocument();

  userEvent.selectOptions(screen.getByRole('combobox', { name: 'Table' }), 'rejects');
  const rej = screen.getByRole('region', { name: 'Common receipt rejects' });
  expect(within(rej).getByText('Due-in detail not loaded')).toBeInTheDocument();
  expect(within(rej).getByText(/^Source: DAFI 24-602V2, Table A9.8/)).toBeInTheDocument();
});

test('old AFH 23-123 Volume 2 citations point to the ILS-S User\'s Manual appendix that replaced them', () => {
  expect(modernCite('AFH23-123 V2 P1, Table 5.53. Requisition Advice Codes.')).toBe("ILS-S User's Manual App 12 (was AFH 23-123 V2 Pt 1), Table 5.53. Requisition Advice Codes.");
  expect(modernCite('AFH 23-123,Vol 2, Pt 1, Ch5')).toBe("ILS-S User's Manual App 12 (was AFH 23-123 V2 Pt 1), Ch5");
  expect(modernCite('AFH 23-123, V2, Pt2, Ch 8')).toBe("ILS-S User's Manual App 13 (was AFH 23-123 V2 Pt 2), Ch 8");
  expect(modernCite('AFH 23-123 Vol 2 Pt 3')).toBe("ILS-S User's Manual App 14 (was AFH 23-123 V2 Pt 3)");
  expect(modernCite('AFH23-123 V1, Table 2.112.')).toBe('AFH23-123 V1, Table 2.112.');
  // AFI 24-203 was replaced by DAFI 24-602V2.
  expect(JSON.stringify(C)).not.toMatch(/AFI 24-203/);
  expect(C.tric['1SI'][0][1]).toBe('DAFI 24-602V2, para A9.5.1.2');
  expect(C.tric.DRA[0][1]).toBe("ILS-S User's Manual App 12, para 3.3.1.3.1");
});

test('receiving tables come from DAFI 24-602V2 Attachment 9 and Vol 1 TEX codes', () => {
  const rows = id => CATALOG.find(t => t.id === id).rows({ C, I, R });
  const recQ = rows('tex').find(r => r[0] === 'Q' && r[1].startsWith('REC'));
  expect(recQ[1]).toBe('REC: Receipt of misidentified materiel.');
  expect(recQ[2]).toMatch(/Wrong item received.*\(DAFI 24-602V2, para A9.9.9 and Table A9.7\)$/);
  expect(rows('tex').length).toBeGreaterThan(200);
  expect(rows('rejects').find(r => r[0] === '356')[2]).toMatch(/serial 9900-9999.*DAFI 24-602V2, Table A9.8/);
  expect(rows('sdr')).toContainEqual(['9X + REC + O', 'Overage receipt']);
  expect(rows('timeGoals')[0]).toEqual(['Receipt: 999 / MICAP / NMCS', 'Process the receipt within 4 hours of when the materiel arrived.', 'DAFI 24-602V2, Table 3.1']);
  expect(rows('notices').map(r => r[0])).toEqual(['S032', 'S033', 'S034', 'S035', 'S036', 'S037']);
});

test('finds the UJC table by acronym and exact code and explains the code on focus', async () => {
  render(<><CodeLookup /><AcronymTooltip /></>);
  await screen.findByRole('heading', { name: 'Code Lookup' });

  const input = screen.getByRole('searchbox', { name: 'Search codes and meanings' });
  userEvent.type(input, 'UJC');
  const table = screen.getByRole('region', { name: 'Urgency justification codes (UJC)' });
  userEvent.click(within(table).getByRole('button', { name: 'Urgency justification codes (UJC)' }));
  expect(within(screen.getByRole('region', { name: 'Urgency justification codes (UJC)' })).getByText('AR')).toBeInTheDocument();

  userEvent.clear(input);
  userEvent.type(input, '/A');
  expect(screen.getByText('Battle damage.')).toBeInTheDocument();
  fireEvent.focusIn(screen.getByText('/A'));
  expect(screen.getByRole('tooltip')).toHaveTextContent('Battle damage.');
  expect(screen.getByText(/Source: ILS-S User's Manual App 12, Table 5.9/)).toBeInTheDocument();
});

test('exposes the audited code families with their source-specific meanings', () => {
  const rows = id => CATALOG.find(t => t.id === id).rows({ C, I, R });
  expect(rows('priority')).toHaveLength(15);
  expect(rows('priority')).toContainEqual(['07', 'FAD IV and UND A']);
  expect(rows('micapHour')).toHaveLength(24);
  expect(rows('micapHour')).toContainEqual(['Z', '23:00–24:00']);
  expect(rows('routing')).toContainEqual(['JBB', 'Commercial']);
  expect(rows('afStatus').find(r => r[0] === 'F2')[1]).toMatch(/Military Assistance Program/);
  expect(rows('baseStatus').find(r => r[0] === 'RW')[1]).toMatch(/delayed local purchase receipts/);
  expect(rows('difmStatus').find(r => r[0] === 'AWP')[1]).toMatch(/one AWP due-out/);
});

test('shelf-life tables from ILS-S Ch 41 are in the lookup', () => {
  const rows = id => CATALOG.find(t => t.id === id).rows({ C, I, R });
  expect(rows('itc').map(r => r[0])).toEqual(['V', 'L', 'M', 'R']);
  expect(rows('slarCc').find(r => r[0] === 'U')[1]).toMatch(/inside ILS-S only/);
  expect(rows('slAuth').map(r => r[0])).toEqual(['QSL', 'MQCSS']);
});
