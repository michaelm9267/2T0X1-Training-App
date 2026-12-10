import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import InboundCenter from './InboundCenter';
import { STEPS } from './InboundTour';

const card = () => screen.getByRole('dialog', { name: /./ });
const next = () => userEvent.click(within(card()).getByRole('button', { name: 'Next' }));

test('every step that points at the screen names a tool or the tool picker', () => {
  for (const s of STEPS.filter(x => x.target && x.target !== 'picker')) expect(s.tool).toBeTruthy();
});

test('walks through the tab, switching tools and loading the CTH sample when a step needs it', async () => {
  render(<InboundCenter />);
  userEvent.click(screen.getByRole('button', { name: 'Supply Tools' }));
  userEvent.click(screen.getByRole('button', { name: 'Walkthrough: how to use this tab' }));
  expect(card()).toHaveAccessibleName('Welcome to Inbound Training');
  expect(within(card()).getByText(`Step 1 of ${STEPS.length}`)).toBeInTheDocument();
  expect(within(card()).getByRole('button', { name: 'Back' })).toBeDisabled();

  while (!/In plain English/.test(card().textContent)) next();
  expect(await screen.findByText('19 transaction lines read')).toBeInTheDocument();

  while (!/INQSN Decoder/.test(within(card()).getByRole('heading').textContent)) next();
  expect(screen.getByRole('button', { name: /INQSN Decoder/ })).toHaveAttribute('aria-pressed', 'true');

  userEvent.click(within(card()).getByRole('button', { name: 'Back' }));
  expect(screen.getByRole('button', { name: /CTH Decoder/ })).toHaveAttribute('aria-pressed', 'true');

  fireEvent.keyDown(document, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

test('the last step finishes the walkthrough', () => {
  render(<InboundCenter />);
  userEvent.click(screen.getByRole('button', { name: 'Supply Tools' }));
  userEvent.click(screen.getByRole('button', { name: 'Walkthrough: how to use this tab' }));
  for (let i = 1; i < STEPS.length; i++) next();
  expect(card()).toHaveAccessibleName('You are ready');
  userEvent.click(within(card()).getByRole('button', { name: 'Finish' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
