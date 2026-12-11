import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import axios from 'axios';

import ScenarioImport from './ScenarioImport';

jest.mock('axios');

const validationMessage = /validation passed/i;

async function validateScenario() {
  axios.get.mockResolvedValue({
    data: { scenarios: [{ slug: 'test-scenario' }] },
  });
  axios.post.mockResolvedValueOnce({ data: { counts: { injections: 1 } } });

  render(<ScenarioImport password="test-password" />);
  await screen.findByRole('option', { name: 'test-scenario' });
  fireEvent.click(screen.getByRole('button', { name: 'Validate' }));
  await screen.findByText(validationMessage);
}

beforeEach(() => {
  jest.resetAllMocks();
});

it('replaces the validation result with import success and refresh instructions', async () => {
  await validateScenario();
  axios.post.mockResolvedValueOnce({ data: { ok: true } });

  fireEvent.click(screen.getByRole('button', { name: 'Import Scenario' }));

  await screen.findByText(/scenario successfully imported/i);
  expect(screen.queryByText(validationMessage)).toBeNull();
  expect(screen.getByText(/refresh any open tabs/i)).toBeTruthy();
  expect(axios.post).toHaveBeenLastCalledWith(
    expect.stringMatching(/\/admin\/scenarios\/import$/),
    { scenarioSlug: 'test-scenario', password: 'test-password' },
  );
});

it('shows an unconfirmed import when the request fails without a response', async () => {
  await validateScenario();
  axios.post.mockRejectedValueOnce(new Error('Network error'));

  fireEvent.click(screen.getByRole('button', { name: 'Import Scenario' }));

  await screen.findByText(/couldn't confirm the import/i);
  expect(screen.queryByText(validationMessage)).toBeNull();
  expect(screen.queryByText(/scenario successfully imported/i)).toBeNull();
});

it('shows a validation message that arrives without itemized errors', async () => {
  axios.get.mockResolvedValue({
    data: { scenarios: [{ slug: 'test-scenario' }] },
  });
  axios.post.mockRejectedValueOnce({
    response: {
      data: {
        validation: true,
        message: 'Airtable authorization error. Check the base access.',
      },
    },
  });

  render(<ScenarioImport password="test-password" />);
  await screen.findByRole('option', { name: 'test-scenario' });
  fireEvent.click(screen.getByRole('button', { name: 'Validate' }));

  await screen.findByText(/airtable authorization error/i);
});

it('replaces an earlier import error when validation fails', async () => {
  await validateScenario();
  axios.post.mockRejectedValueOnce(new Error('Network error'));
  fireEvent.click(screen.getByRole('button', { name: 'Import Scenario' }));
  await screen.findByText(/couldn't confirm the import/i);

  axios.post.mockRejectedValueOnce(new Error('Network error'));
  fireEvent.click(screen.getByRole('button', { name: 'Validate' }));

  await screen.findByText(/couldn't reach the server to validate/i);
  expect(screen.queryByText(/couldn't confirm the import/i)).toBeNull();
});
