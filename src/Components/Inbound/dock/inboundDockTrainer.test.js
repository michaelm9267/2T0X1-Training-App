import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import InboundDockTrainer, { STORAGE_KEY } from './InboundDockTrainer';
import InboundCenter from '../InboundCenter';
import { fmtTime, newDockState, seeded, VEHICLE_ITEMS, WRONG_ADDRESS } from './dockLogic';

beforeEach(() => localStorage.removeItem(STORAGE_KEY));

test('receives a clean truck from seal to debrief', () => {
  const initial = newDockState({ random: seeded(21), problems: [], features: { priority: false, hazmat: false, tps: false } });
  const sc = initial.scenario;
  render(<InboundDockTrainer initial={initial} />);
  expect(screen.getByRole('note')).toHaveTextContent(/check the consignee/);
  const blCheck = screen.getByRole('group', { name: 'Check the bill of lading' });
  expect(screen.getByLabelText('Bill of lading')).toHaveTextContent('FB5000');
  userEvent.click(within(blCheck).getByRole('button', { name: /Yes: addressed to us/ }));
  expect(screen.getByLabelText('Bill of lading')).toHaveTextContent(/addressed to FB5000. Carry on/);

  userEvent.click(screen.getByRole('tab', { name: 'Delivery receipt' }));
  const receipt = screen.getByLabelText('Delivery receipt');
  userEvent.type(within(receipt).getByLabelText('Arrived (HHMM)'), fmtTime(sc.arrival));

  // No TPS freight, so no seal to check.
  expect(screen.queryByRole('button', { name: /Door seal/ })).not.toBeInTheDocument();
  expect(within(receipt).queryByLabelText('Seal number')).not.toBeInTheDocument();
  expect(screen.getByRole('list', { name: 'Steps' })).not.toHaveTextContent('Check the seal');
  userEvent.click(screen.getByRole('button', { name: 'Open trailer doors' }));

  for (const p of sc.pieces) {
    userEvent.click(screen.getByRole('button', { name: new RegExp(`TCN ${p.tcn}, piece ${p.piece} of ${p.of}, on the truck`) }));
    expect(screen.getByLabelText(`Shipping label for ${p.tcn}`)).toBeInTheDocument();
    userEvent.click(screen.getByRole('button', { name: 'Offload to staging' }));
    const panel = screen.getByLabelText('Selected piece');
    userEvent.click(within(panel).getByLabelText('Good'));
    userEvent.click(within(panel).getByRole('button', { name: 'General' }));
  }
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();

  userEvent.click(screen.getByRole('tab', { name: 'Tally sheet' }));
  expect(screen.getByLabelText('Tally sheet')).toHaveTextContent(`Pieces offloaded: ${sc.pieces.length}`);
  userEvent.click(screen.getByRole('tab', { name: 'Delivery receipt' }));
  const r = screen.getByLabelText('Delivery receipt');
  userEvent.type(within(r).getByLabelText('Pieces received'), String(sc.pieces.length));
  userEvent.type(within(r).getByLabelText('Your printed name'), 'SSGT DOE');
  userEvent.type(within(r).getByLabelText('Your signature'), 'J Doe');
  const clock = Number(screen.getByRole('group', { name: /Dock clock/ }).getAttribute('aria-label').match(/clock (\d{4})/)[1]);
  userEvent.type(within(r).getByLabelText('Departed (HHMM)'), String(clock).padStart(4, '0'));
  userEvent.click(within(r).getByRole('button', { name: 'Ask the driver to sign' }));
  userEvent.click(screen.getByRole('button', { name: 'Release the truck' }));

  const debrief = screen.getByRole('region', { name: 'Debrief' });
  expect(debrief).toHaveTextContent('100%');
  expect(debrief).toHaveTextContent('no discrepancies');
});

test('a TPS truck is sealed: the seal is checked before the doors open', () => {
  const initial = newDockState({ random: seeded(8), problems: [], features: { priority: false, hazmat: false, tps: true, aae: false } });
  render(<InboundDockTrainer initial={initial} />);
  expect(screen.getByRole('list', { name: 'Steps' })).toHaveTextContent('Check the seal');
  userEvent.click(screen.getByRole('button', { name: /Yes: addressed to us/ }));
  userEvent.click(screen.getByRole('button', { name: /Door seal/ }));
  expect(screen.getByLabelText('Seal')).toHaveTextContent(initial.scenario.seal.number);
  userEvent.click(screen.getByRole('button', { name: 'Seal checked' }));
  userEvent.click(screen.getByRole('tab', { name: 'Delivery receipt' }));
  expect(within(screen.getByLabelText('Delivery receipt')).getByLabelText('Seal number')).toBeInTheDocument();
  userEvent.click(screen.getByRole('button', { name: 'Open trailer doors' }));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('a mismatched seal: photograph it, inventory every line and flag it for reporting', () => {
  const initial = newDockState({ random: seeded(8), problems: ['seal-mismatch'], features: { priority: false, hazmat: false, tps: true, aae: false } });
  const sc = initial.scenario;
  render(<InboundDockTrainer initial={initial} />);
  userEvent.click(screen.getByRole('button', { name: /Yes: addressed to us/ }));
  expect(screen.queryByLabelText('Seal replacement entry')).not.toBeInTheDocument();
  userEvent.click(screen.getByRole('button', { name: /Door seal/ }));
  userEvent.click(screen.getByRole('button', { name: 'Seal checked' }));
  userEvent.click(screen.getByRole('button', { name: 'Photograph the seal' }));
  expect(screen.getByLabelText('Seal')).toHaveTextContent('Photographed on the doors');
  userEvent.click(screen.getByRole('button', { name: 'Open trailer doors' }));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  userEvent.click(screen.getByRole('tab', { name: 'Tally sheet' }));
  const inventory = screen.getByRole('group', { name: 'Immediate inventory' });
  for (const l of sc.bl.lines) userEvent.type(within(inventory).getByLabelText(`Pieces counted for ${l.tcn}`), String(l.pieces));
  userEvent.click(within(inventory).getByRole('button', { name: 'Record inventory' }));
  expect(inventory).toHaveTextContent('Inventory recorded at');
  userEvent.click(screen.getByRole('tab', { name: 'Delivery receipt' }));
  const receipt = screen.getByLabelText('Delivery receipt');
  userEvent.click(within(receipt).getByRole('checkbox', { name: /Seal discrepancy/ }));
  expect(within(receipt).getByRole('checkbox', { name: /Seal discrepancy/ })).toBeChecked();
  userEvent.selectOptions(within(receipt).getByLabelText('Type'), 'seal');
  userEvent.click(within(receipt).getByRole('button', { name: 'Add exception' }));
  expect(within(receipt).getByRole('button', { name: /Remove Seal problem/ })).toBeInTheDocument();
});

test('a replaced seal shows its entry on the bill of lading', () => {
  const initial = newDockState({ random: seeded(8), problems: ['seal-replaced'], features: { priority: false, hazmat: false, tps: true } });
  render(<InboundDockTrainer initial={initial} />);
  expect(screen.getByLabelText('Seal replacement entry')).toHaveTextContent(initial.scenario.seal.number);
});

test('an AA&E truck: inspect the vehicle on the DD 626, then work the 1907, REPSHIP and 4388', () => {
  const initial = newDockState({ random: seeded(5), problems: ['vehicle'], features: { priority: false, hazmat: false, tps: true } });
  const sc = initial.scenario;
  render(<InboundDockTrainer initial={initial} />);
  expect(screen.getByRole('list', { name: 'Steps' })).toHaveTextContent('Inspect the vehicle (DD 626)');
  userEvent.click(screen.getByRole('button', { name: /Yes: addressed to us/ }));
  userEvent.click(screen.getByRole('button', { name: /Door seal/ }));
  userEvent.click(screen.getByRole('button', { name: 'Seal checked' }));
  userEvent.click(screen.getByRole('button', { name: /Truck and trailer/ }));
  const bad = VEHICLE_ITEMS.find(([id]) => id === sc.docs.dd626.deficient);
  expect(screen.getByLabelText('Vehicle')).toHaveTextContent(bad[3]);
  userEvent.click(screen.getByRole('tab', { name: 'DD 626' }));
  for (const [id, label] of VEHICLE_ITEMS) userEvent.click(screen.getByRole('radio', { name: `${label}: ${id === bad[0] ? 'unsatisfactory' : 'satisfactory'}` }));
  userEvent.click(screen.getByRole('button', { name: 'Record inspection' }));
  userEvent.click(screen.getByRole('button', { name: /stays off the highway/ }));
  userEvent.click(screen.getByRole('button', { name: 'Open trailer doors' }));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();

  userEvent.click(screen.getByRole('tab', { name: 'DD 1907' }));
  const form = screen.getByLabelText('DD Form 1907');
  expect(form).toHaveTextContent(`TRL ${sc.trailer}`);
  userEvent.click(within(form).getByRole('radio', { name: /Matches the BL/ }));
  userEvent.click(within(form).getByRole('button', { name: 'Record finding' }));
  userEvent.type(within(form).getByLabelText('Your name for the DD 1907'), 'SSGT DOE');
  userEvent.click(within(form).getByRole('button', { name: 'Sign for custody' }));
  userEvent.click(within(form).getByRole('button', { name: /Give the driver the original/ }));
  expect(within(form).getByRole('button', { name: /Original given/ })).toBeDisabled();
  userEvent.click(screen.getByRole('tab', { name: 'REPSHIP' }));
  userEvent.click(screen.getByRole('button', { name: 'Confirm receipt to the shipping TO' }));
  userEvent.click(screen.getByRole('tab', { name: 'DAF 4388' }));
  userEvent.selectOptions(screen.getByLabelText('Certified by'), 'tsgt');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('an LTL truck has no TPS papers', () => {
  render(<InboundDockTrainer initial={newDockState({ random: seeded(5), problems: [], features: { priority: false, hazmat: false, tps: false } })} />);
  expect(screen.queryByRole('tab', { name: 'DD 1907' })).not.toBeInTheDocument();
  expect(screen.queryByRole('tab', { name: 'REPSHIP' })).not.toBeInTheDocument();
});

test('a truck addressed to another base is sent on without being opened', () => {
  render(<InboundDockTrainer initial={newDockState({ random: seeded(15), problems: [WRONG_ADDRESS] })} />);
  expect(screen.getByLabelText('Bill of lading')).toHaveTextContent('FB5004');
  userEvent.click(screen.getByRole('button', { name: /No: send the driver/ }));
  const debrief = screen.getByRole('region', { name: 'Debrief' });
  expect(debrief).toHaveTextContent('100%');
  expect(debrief).toHaveTextContent('addressed to another installation');
  expect(screen.getByRole('button', { name: 'Open trailer doors' })).toBeDisabled();
});

test('the Inbound tab opens on the dock and Supply Tools holds the tools', () => {
  render(<InboundCenter />);
  expect(screen.getByRole('button', { name: 'Open trailer doors' })).toBeInTheDocument();
  userEvent.click(screen.getByRole('button', { name: 'Supply Tools' }));
  expect(screen.getByRole('button', { name: /Shelf Life Calculator/ })).toBeInTheDocument();
  userEvent.click(screen.getByRole('button', { name: 'Back to the dock' }));
  expect(screen.getByRole('button', { name: 'Open trailer doors' })).toBeInTheDocument();
});

test('with the dock turned off (the live site), Inbound opens straight on Supply Tools', () => {
  render(<InboundCenter dock={false} />);
  expect(screen.queryByRole('button', { name: 'Supply Tools' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Back to the dock/ })).not.toBeInTheDocument();
  expect(screen.getByRole('group', { name: 'Choose a tool' })).toBeInTheDocument();
  expect(screen.queryByRole('list', { name: 'Steps' })).not.toBeInTheDocument();
});
