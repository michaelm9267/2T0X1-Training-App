import { act, fireEvent, render, screen } from '@testing-library/react';
import AcronymTooltip from './AcronymTooltip';
import { acronymAt, findAcronyms, glossaryFor, lookup } from './acronyms';

test('finds glossary terms as whole words, plurals, and parts of paired words', () => {
  expect(findAcronyms('Record the TCN and GWT.').map(hit => hit.term)).toEqual(['TCN', 'GWT']);
  expect(lookup('DoDAACs')).toBe('DoDAAC');
  expect(findAcronyms('Consignor/POE')).toEqual([{ term: 'POE', start: 10, end: 13 }]);
  expect(findAcronyms('ISU-90 container')[0].term).toBe('ISU-90');
  expect(findAcronyms('Record the raw tcn at this age')).toEqual([]);
  expect(acronymAt('D1 / W1 (FAW)', 10).term).toBe('FAW');
  expect(acronymAt('D1 / W1 (FAW)', 3)).toBeUndefined();
});

test('hovering an acronym shows what it means and moving away hides it', () => {
  render(<><p>Verify the TCN on the label</p><AcronymTooltip /></>);
  const text = screen.getByText('Verify the TCN on the label').firstChild;
  const original = { caret: document.caretRangeFromPoint, rects: Range.prototype.getClientRects };
  const raf = jest.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => { callback(); return 1; });
  Range.prototype.getClientRects = () => [{ left: 100, right: 130, top: 10, bottom: 26, width: 30, height: 16 }];
  try {
    document.caretRangeFromPoint = () => ({ startContainer: text, startOffset: 12 });
    act(() => { fireEvent.mouseMove(document, { clientX: 110, clientY: 18 }); });
    expect(screen.getByRole('tooltip')).toHaveTextContent('TCNTransportation Control Number');
    document.caretRangeFromPoint = () => ({ startContainer: text, startOffset: 2 });
    act(() => { fireEvent.mouseMove(document, { clientX: 20, clientY: 18 }); });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  } finally {
    document.caretRangeFromPoint = original.caret;
    Range.prototype.getClientRects = original.rects;
    raf.mockRestore();
  }
});

test('WAPS study tool text uses the WAPS glossary, and other screens do not', () => {
  render(<>
    <main data-glossary="waps"><p>Ask the TO about the CBA</p></main>
    <p>Ask the TO about the CBA</p>
    <AcronymTooltip />
  </>);
  const [study, other] = screen.getAllByText('Ask the TO about the CBA').map(p => p.firstChild);
  const original = { caret: document.caretRangeFromPoint, rects: Range.prototype.getClientRects };
  const raf = jest.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => { callback(); return 1; });
  Range.prototype.getClientRects = () => [{ left: 100, right: 130, top: 10, bottom: 26, width: 30, height: 16 }];
  try {
    document.caretRangeFromPoint = () => ({ startContainer: study, startOffset: 9 });
    act(() => { fireEvent.mouseMove(document, { clientX: 110, clientY: 18 }); });
    expect(screen.getByRole('tooltip')).toHaveTextContent('TOTransportation Officer');
    document.caretRangeFromPoint = () => ({ startContainer: other, startOffset: 9 });
    act(() => { fireEvent.mouseMove(document, { clientX: 110, clientY: 18 }); });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  } finally {
    document.caretRangeFromPoint = original.caret;
    Range.prototype.getClientRects = original.rects;
    raf.mockRestore();
  }
});

test('code tooltips use the row meaning even when the same code appears in multiple tables', () => {
  render(<>
    <code tabIndex={0} data-code-meaning="Priority Designator">PD</code>
    <code tabIndex={0} data-code-meaning="Delivered to the pier">PD</code>
    <AcronymTooltip />
  </>);
  const [priority, status] = screen.getAllByText('PD');
  const raf = jest.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => { callback(); return 1; });
  try {
    fireEvent.mouseMove(status);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Delivered to the pier');
    fireEvent.focusIn(priority);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Priority Designator');
    fireEvent.keyDown(priority, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  } finally {
    raf.mockRestore();
  }
});

test('supply terms use the inbound meaning without changing their meaning elsewhere', () => {
  render(<><p data-glossary="supply">ISU and UJC</p><p>ISU container</p></>);
  const supply = glossaryFor(screen.getByText('ISU and UJC'));
  expect(supply.ISU).toBe('Issue transaction in ILS-S');
  expect(supply.UJC).toBe('Urgency Justification Code');
  expect(glossaryFor(screen.getByText('ISU container')).ISU).toMatch(/Internal Slingable Unit/);
});

test('recognizes both spellings of ammunition and explosives and explains the supply context', () => {
  render(<><p data-glossary="supply">AE transactions</p><p>Handle AE and A&E</p></>);
  expect(findAcronyms('Handle AE and A&E').map(hit => hit.term)).toEqual(['AE', 'A&E']);
  expect(glossaryFor(screen.getByText('Handle AE and A&E')).AE).toBe('Ammunition and Explosives');
  expect(glossaryFor(screen.getByText('AE transactions')).AE).toMatch(/Ammunition and Explosives.*supply status/);
});
