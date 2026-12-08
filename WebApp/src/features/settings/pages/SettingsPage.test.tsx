import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BACKUP_UPLOAD } from '@/config/constants.ts';
import { apiError, healthy, mockApi, ok, route, type MockRequest } from '@/test/mockApi.ts';
import { renderApp } from '@/test/renderApp.tsx';

import type { ImportReport } from '../api/backupApi.ts';
import type { Settings } from '../api/settingsApi.ts';

const settings: Settings = {
  language: 'en',
  reviewGroupSize: 30,
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const settingsRoute = (data: Settings = settings) => route('GET', '/settings', ok(data));

/** PATCH /settings echoes the merged settings, like the backend. */
const patchRoute = route('PATCH', '/settings', (request) =>
  ok({ ...settings, ...(request.body as Partial<Settings>) }),
);

const writes = (calls: MockRequest[], path: string) =>
  calls.filter((call) => call.path === path && call.method !== 'GET');

// applyAccept: false so a file the <input accept> would hide can still be tested.
const user = userEvent.setup({ applyAccept: false });

function fileInput(): HTMLInputElement {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (input === null) throw new Error('No file input');
  return input;
}

const backupFile = (name = 'backup.json') =>
  new File(['{"version":1,"vocabularies":[]}'], name, { type: 'application/json' });

async function newestDialog(): Promise<HTMLElement> {
  const dialog = (await screen.findAllByRole('dialog')).at(-1);
  if (dialog === undefined) throw new Error('No dialog open');
  return dialog;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Settings: language', () => {
  it('saves the language on the backend and then switches the UI', async () => {
    const { calls } = mockApi(healthy, settingsRoute(), patchRoute);
    renderApp('/settings');

    await user.click(await screen.findByRole('combobox', { name: /language of the whole app/ }));
    await user.click(await screen.findByText('Vietnamese'));

    expect(await screen.findByRole('heading', { level: 2, name: 'Cài đặt' })).toBeTruthy();
    expect(writes(calls, '/settings').map((call) => call.body)).toEqual([{ language: 'vi' }]);
    expect(document.documentElement.lang).toBe('vi');
  });

  it('keeps the current language when saving fails', async () => {
    mockApi(
      healthy,
      settingsRoute(),
      route('PATCH', '/settings', apiError(503, 'DATABASE_UNAVAILABLE')),
    );
    renderApp('/settings');

    await user.click(await screen.findByRole('combobox', { name: /language of the whole app/ }));
    await user.click(await screen.findByText('Vietnamese'));

    expect(
      await screen.findByText('The language could not be saved, so it was not changed.'),
    ).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Settings' })).toBeTruthy();
  });

  it('uses the language stored on the backend when the app starts', async () => {
    mockApi(
      healthy,
      settingsRoute({ ...settings, language: 'vi' }),
      route('GET', '/vocabularies', ok([], { page: 1, pageSize: 20, total: 0 })),
    );
    renderApp('/vocabulary');

    expect(await screen.findByRole('heading', { level: 2, name: 'Từ vựng' })).toBeTruthy();
  });
});

describe('Settings: review group size', () => {
  it('validates the size in the browser before saving', async () => {
    const { calls } = mockApi(healthy, settingsRoute(), patchRoute);
    renderApp('/settings');
    const input = await screen.findByRole('spinbutton', { name: 'Group size' });

    await user.clear(input);
    await user.type(input, '4');
    await user.click(screen.getByRole('button', { name: /Save/ }));

    expect(await screen.findByText('Must be at least 5.')).toBeTruthy();
    expect(writes(calls, '/settings')).toHaveLength(0);
  });

  it('saves a valid size and confirms that groups were recalculated', async () => {
    const { calls } = mockApi(healthy, settingsRoute(), patchRoute);
    renderApp('/settings');
    const input = await screen.findByRole('spinbutton', { name: 'Group size' });

    await user.clear(input);
    await user.type(input, '50');
    await user.click(screen.getByRole('button', { name: /Save/ }));

    expect(await screen.findByText('Saved. Review groups now have 50 words each.')).toBeTruthy();
    expect(writes(calls, '/settings').map((call) => call.body)).toEqual([{ reviewGroupSize: 50 }]);
  });
});

describe('Settings: backup export', () => {
  it('downloads the file with the server file name and reports the word count', async () => {
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    mockApi(
      healthy,
      settingsRoute(),
      route('GET', '/backup/export', {
        body: { version: 1, vocabularies: [] },
        headers: {
          'Content-Disposition':
            'attachment; filename="english-helper-backup-20261202-093000.json"',
          'X-Backup-Record-Count': '2',
        },
      }),
    );
    renderApp('/settings');

    await user.click(await screen.findByRole('button', { name: /Export backup/ }));

    expect(await screen.findByText('Backup downloaded (2 words).')).toBeTruthy();
    expect(click).toHaveBeenCalledOnce();
    const link = click.mock.contexts[0] as HTMLAnchorElement;
    expect(link.download).toBe('english-helper-backup-20261202-093000.json');
  });

  it('shows a localized error when the export fails', async () => {
    mockApi(healthy, settingsRoute(), route('GET', '/backup/export', 'network-error'));
    renderApp('/settings');

    await user.click(await screen.findByRole('button', { name: /Export backup/ }));

    expect(await screen.findByText('The backup could not be exported.')).toBeTruthy();
  });
});

describe('Settings: backup import', () => {
  const report: ImportReport = {
    imported: 3,
    duplicates: 1,
    invalid: 1,
    issues: [
      { index: 0, reason: 'DUPLICATE_ID' },
      { index: 4, reason: 'INCONSISTENT_STATISTICS', field: 'reviewCount' },
    ],
  };

  it('asks for confirmation, uploads the file and shows the counts and issues', async () => {
    const { calls } = mockApi(
      healthy,
      settingsRoute(),
      route('POST', '/backup/import', ok(report)),
    );
    renderApp('/settings');
    await screen.findByRole('button', { name: /Import backup/ });

    await user.upload(fileInput(), backupFile('my-words.json'));
    // antd renders a confirm title twice (heading + accessible name), so query by dialog name.
    const confirm = await screen.findByRole('dialog', { name: 'Import “my-words.json”?' });
    expect(writes(calls, '/backup/import')).toHaveLength(0);
    await user.click(within(confirm).getByRole('button', { name: 'Import' }));

    // In tests every antd dialog is labelled by the same id, so find this one through its title.
    const result = (await screen.findByText('Import finished')).closest<HTMLElement>(
      '[role="dialog"]',
    );
    if (result === null) throw new Error('No result dialog');
    const uploaded = writes(calls, '/backup/import')[0]?.form?.get('file');
    expect(uploaded instanceof File && uploaded.name).toBe('my-words.json');
    expect(within(result).getByText('Imported').closest('.ant-statistic')?.textContent).toContain(
      '3',
    );
    await user.click(within(result).getByText('2 records were not imported'));
    expect(await within(result).findByText('Record 1: already exists (same ID)')).toBeTruthy();
    expect(within(result).getByText('Record 5: the review statistics do not add up')).toBeTruthy();
  });

  it('uploads nothing when the confirmation is cancelled', async () => {
    const { calls } = mockApi(healthy, settingsRoute());
    renderApp('/settings');
    await screen.findByRole('button', { name: /Import backup/ });

    await user.upload(fileInput(), backupFile());
    await user.click(within(await newestDialog()).getByRole('button', { name: 'Cancel' }));

    // jsdom never finishes antd's close animation, so assert on the effect instead: no upload,
    // and the page is usable again.
    expect(await screen.findByRole('button', { name: /Import backup/ })).toBeTruthy();
    expect(writes(calls, '/backup/import')).toHaveLength(0);
  });

  it.each([
    ['IMPORT_MALFORMED_JSON', 'This file is not a valid JSON backup.'],
    [
      'IMPORT_UNSUPPORTED_VERSION',
      'This backup was made by an unsupported version of English Helper.',
    ],
    ['IMPORT_INVALID_STRUCTURE', 'This file is not an English Helper backup.'],
  ])('explains %s and that nothing changed', async (code, message) => {
    mockApi(healthy, settingsRoute(), route('POST', '/backup/import', apiError(400, code)));
    renderApp('/settings');
    await screen.findByRole('button', { name: /Import backup/ });

    await user.upload(fileInput(), backupFile());
    await user.click(within(await newestDialog()).getByRole('button', { name: 'Import' }));

    expect(await screen.findByText(message)).toBeTruthy();
    expect(screen.getByText('No data was changed.')).toBeTruthy();
  });

  it('refuses a file over the size limit before uploading it', async () => {
    const { calls } = mockApi(healthy, settingsRoute());
    renderApp('/settings');
    await screen.findByRole('button', { name: /Import backup/ });
    const huge = backupFile();
    Object.defineProperty(huge, 'size', { value: BACKUP_UPLOAD.maxBytes + 1 });

    await user.upload(fileInput(), huge);

    expect(await screen.findByText('This file is too large. The maximum is 100 MB.')).toBeTruthy();
    expect(writes(calls, '/backup/import')).toHaveLength(0);
  });
});
