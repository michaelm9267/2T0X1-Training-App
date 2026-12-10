import { render, screen, fireEvent } from '@testing-library/react';
import I from './inqCodes.json';
import { computeShelfLife, slarCondition, slcInfo, receiptAction } from './shelfLife';
import ShelfLifeCalculator from './ShelfLifeCalculator';

const d = (y, m, day = 1) => new Date(y, m - 1, day);

describe('shelf-life math', () => {
  test('reads type and months from the code table', () => {
    expect(slcInfo(I, 'Y')).toMatchObject({ type: 1, months: 180 });
    expect(slcInfo(I, '4')).toMatchObject({ type: 2, months: 12 });
    expect(slcInfo(I, 'V')).toMatchObject({ type: 1, months: null });
    expect(slcInfo(I, 'X')).toMatchObject({ type: 2, months: null });
    expect(slcInfo(I, '0')).toMatchObject({ type: 0 });
  });

  test('Type I: DOM 04/2013 + code Y (180 months) expires 04/2028, counted from the 1st', () => {
    const r = computeShelfLife(I, { code: 'Y', startMonth: d(2013, 4, 20), asOf: d(2026, 12, 9) });
    expect(r.start).toEqual(d(2013, 4, 1));
    expect(r.end).toEqual(d(2028, 4, 1));
    expect(r.endLabel).toMatch(/expiration/i);
    expect(r.expired).toBe(false);
    expect(r.monthsLeft).toBe(15);
    expect(r.slar.cc).toBe('A');
    expect(r.dvdOk).toBe(false);
  });

  test('Type II gives a next inspect/test date', () => {
    const r = computeShelfLife(I, { code: '4', startMonth: d(2026, 6), asOf: d(2026, 6, 15) });
    expect(r.end).toEqual(d(2027, 6, 1));
    expect(r.endLabel).toMatch(/inspect\/test/);
    expect(r.dvdOk).toBe(true);
  });

  test('FSC 8040 can start from the date shipped; other FSCs ignore it', () => {
    const args = { code: 'H', startMonth: d(2025, 1), shippedMonth: d(2025, 9), useShipped: true, asOf: d(2026, 1, 1) };
    const glue = computeShelfLife(I, { ...args, fsc: '8040' });
    expect(glue.start).toEqual(d(2025, 9, 1));
    expect(glue.end).toEqual(d(2026, 9, 1));
    expect(glue.basis).toMatch(/shipped/i);
    const other = computeShelfLife(I, { ...args, fsc: '8030' });
    expect(other.start).toEqual(d(2025, 1, 1));
    expect(computeShelfLife(I, { ...args, fsc: '8040', shippedMonth: null }).error).toMatch(/shipped/);
  });

  test('V and X need months; a future DOM is rejected', () => {
    expect(computeShelfLife(I, { code: 'V', startMonth: d(2020, 1), asOf: d(2026, 1, 1) }).error).toMatch(/months/);
    expect(computeShelfLife(I, { code: 'X', startMonth: d(2020, 1), asOf: d(2026, 1, 1) }).error).toMatch(/over 60/);
    expect(computeShelfLife(I, { code: 'V', months: '90', startMonth: d(2020, 1), asOf: d(2026, 1, 1) }).end).toEqual(d(2027, 7, 1));
    expect(computeShelfLife(I, { code: 'Y', startMonth: d(2027, 1), asOf: d(2026, 1, 1) }).error).toMatch(/future/);
    expect(computeShelfLife(I, { code: '0', startMonth: d(2020, 1) }).none).toBe(true);
  });

  test('condition codes: A, B, C, then Table 41-5 rules 4-7', () => {
    const end = d(2027, 1, 1);
    expect(slarCondition({ type: 1, end, asOf: d(2026, 7, 1) }).cc).toBe('A');
    expect(slarCondition({ type: 1, end, asOf: d(2026, 8, 1) }).cc).toBe('B');
    expect(slarCondition({ type: 1, end, asOf: d(2026, 11, 1) }).cc).toBe('C');
    const past = d(2027, 2, 1);
    expect(slarCondition({ type: 1, end, asOf: past, hazardous: true, errcd: 'XD2' }).cc).toBe('J');
    expect(slarCondition({ type: 2, end, asOf: past, errcd: 'XF3' }).cc).toBe('F');
    expect(slarCondition({ type: 2, end, asOf: past, errcd: 'XB3' }).cc).toBe('J');
    expect(slarCondition({ type: 1, end, asOf: past, errcd: 'XB3' }).cc).toBe('H');
  });

  test('receiving steps follow DAFI 24-602V2 A9.7.13', () => {
    expect(receiptAction({ type: 1, expired: false }).join(' ')).toMatch(/block 27/);
    expect(receiptAction({ type: 1, expired: true, errcd: 'XB3' }).join(' ')).toMatch(/condition code H/);
    expect(receiptAction({ type: 1, expired: true, errcd: 'XD2' }).join(' ')).toMatch(/condition code F/);
    expect(receiptAction({ type: 2, expired: true }).join(' ')).toMatch(/qualified inspector/);
  });
});

describe('Shelf Life Calculator screen', () => {
  test('works out the expiration and shows the FSC 8040 option only for 8040', async () => {
    render(<ShelfLifeCalculator />);
    fireEvent.change(await screen.findByLabelText(/Shelf-life code/), { target: { value: 'Y' } });
    fireEvent.change(screen.getByLabelText('Date of manufacture (DOM) month'), { target: { value: '4' } });
    fireEvent.change(screen.getByLabelText('Date of manufacture (DOM) year'), { target: { value: '2013' } });
    fireEvent.change(screen.getByLabelText(/Check date/), { target: { value: '2026-12-09' } });
    expect(screen.getByRole('status')).toHaveTextContent(/APR 2028/);
    expect(screen.getByRole('status')).toHaveTextContent(/15 months left/);
    expect(screen.queryByLabelText(/date shipped instead/)).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/NSN or FSC/), { target: { value: '8040-00-123-4567' } });
    fireEvent.click(screen.getByLabelText(/date shipped instead/));
    expect(screen.getByRole('alert')).toHaveTextContent(/month and year shipped/);
    fireEvent.change(screen.getByLabelText('Date shipped month'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('Date shipped year'), { target: { value: '2014' } });
    expect(screen.getByRole('status')).toHaveTextContent(/JAN 2029/);
  });
});

describe('extensions, ITC and detail balances', () => {
  const base = { code: '6', startMonth: d(2020, 5), asOf: d(2023, 1, 15) }; // 24 months: 05/2022

  test('an extension is added to the original next inspect/test date', () => {
    const r = computeShelfLife(I, { ...base, itc: 'V', extMonths: '12', maxExt: '3', extDone: '1' });
    expect(r.ext.origEnd).toEqual(d(2022, 5, 1));
    expect(r.end).toEqual(d(2023, 5, 1));
    expect(r.ext.left).toBe(2);
    expect(r.ext.authority).toBe('MQCSS');
    expect(r.next.what).toMatch(/Visual/);
    expect(r.next.due).toEqual(d(2022, 11, 1));
    expect(r.next.now).toBe(true);
    expect(computeShelfLife(I, { ...base, itc: 'V', extMonths: '30,20,10', extDone: '2' }).end).toEqual(d(2026, 7, 1));
  });

  test('errors: too many extensions, no months, ITC L needs the lab date', () => {
    expect(computeShelfLife(I, { ...base, itc: 'V', extMonths: '12', maxExt: '1', extDone: '2' }).error).toMatch(/maximum/);
    expect(computeShelfLife(I, { ...base, itc: 'V', extDone: '1' }).error).toMatch(/extension months/);
    expect(computeShelfLife(I, { ...base, itc: 'V', extMonths: '30,20', extDone: '3' }).error).toMatch(/extension months/);
    expect(computeShelfLife(I, { ...base, itc: 'L', extDone: '1' }).error).toMatch(/SLCER/);
    const lab = computeShelfLife(I, { ...base, itc: 'L', extDone: '1', labMonth: d(2025, 5) });
    expect(lab.end).toEqual(d(2025, 5, 1));
    expect(lab.ext.authority).toBe('QSL');
    expect(lab.next.due).toEqual(d(2024, 8, 1));
  });

  test('M and R are due 45 days out; ITC is ignored for Type I', () => {
    const r = computeShelfLife(I, { ...base, asOf: d(2022, 1, 1), itc: 'M' });
    expect(Math.round((r.end - r.next.due) / 86400000)).toBe(45);
    expect(computeShelfLife(I, { code: 'M', startMonth: d(2020, 5), asOf: d(2021, 1, 1), itc: 'V' }).ext).toBeNull();
  });

  test('expired on a detail goes to U, not an FCC', () => {
    expect(computeShelfLife(I, { ...base, location: 'detail' }).slar.cc).toBe('U');
    expect(computeShelfLife(I, { ...base, location: 'warehouse' }).slar.cc).toBe('J');
  });
});
