import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';

import { BACKUP_RECORD_COUNT_HEADER } from '@/config/constants';
import { i18n } from '@/i18n';

import { SETTINGS } from '../fixtures';
import { apiError, mockApi, ok, route, type MockHandler } from '../mockApi';
import { renderApp } from '../renderApp';

const t = i18n.t.bind(i18n);

// Native modules: the share sheet, the cache folder and the document picker.
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(true)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));
const mockWrittenFiles = new Map<string, string>();
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'file:///cache' },
  File: class {
    readonly uri: string;
    constructor(directory: string, name: string) {
      this.uri = `${directory}/${name}`;
    }
    create() {
      mockWrittenFiles.set(this.uri, '');
    }
    write(text: string) {
      mockWrittenFiles.set(this.uri, text);
      return Promise.resolve();
    }
  },
}));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));

const BACKUP_TEXT = '{"format":"english-helper-backup","version":1,"vocabularies":[]}';
const BACKUP_FILE_NAME = 'english-helper-backup-2026-12-09.json';

function settingsBackend(...extra: MockHandler[]): MockHandler[] {
  return [
    ...extra,
    route('GET', '/settings', ok(SETTINGS)),
    route('PATCH', '/settings', (request) => ok({ ...SETTINGS, ...(request.body as object) })),
  ];
}

async function openSettings() {
  await renderApp('/settings');
  await screen.findByText(t('settings.language.title'));
}

beforeEach(() => {
  mockWrittenFiles.clear();
});

describe('settings: language and review', () => {
  it('saves the language, then switches the whole app to it', async () => {
    const { calls } = mockApi(...settingsBackend());
    await openSettings();

    await fireEvent.press(screen.getByRole('button', { name: t('common.languages.vi') }));

    expect(await screen.findByText(t('settings.language.title', { lng: 'vi' }))).toBeOnTheScreen();
    expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({ language: 'vi' });
  });

  it('keeps the language when it cannot be saved', async () => {
    mockApi(...settingsBackend(route('PATCH', '/settings', apiError(500, 'INTERNAL_ERROR'))));
    await openSettings();

    await fireEvent.press(screen.getByRole('button', { name: t('common.languages.vi') }));

    expect(await screen.findByText(t('settings.language.saveFailed'))).toBeOnTheScreen();
    expect(screen.getByText(t('settings.language.title'))).toBeOnTheScreen();
  });

  it('saves a new review group size', async () => {
    const { calls } = mockApi(...settingsBackend());
    await openSettings();

    await fireEvent.changeText(screen.getByLabelText(t('settings.review.groupSize')), '30');
    await fireEvent.press(screen.getByText(t('common.save')));

    expect(await screen.findByText(t('settings.review.saved', { size: 30 }))).toBeOnTheScreen();
    expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({ reviewGroupSize: 30 });
  });

  it.each([
    ['3', t('validation.numberTooSmall', { minimum: 5 })],
    ['201', t('validation.numberTooBig', { maximum: 200 })],
    ['2.5', t('validation.invalid')],
    [' ', t('validation.required')],
  ])('refuses the group size "%s" before sending it', async (value, message) => {
    const { calls } = mockApi(...settingsBackend());
    await openSettings();

    await fireEvent.changeText(screen.getByLabelText(t('settings.review.groupSize')), value);
    await fireEvent.press(screen.getByText(t('common.save')));

    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(calls.some((call) => call.method === 'PATCH')).toBe(false);
  });
});

describe('settings: backup', () => {
  it('exports the backup to a file and opens the share sheet', async () => {
    mockApi(
      ...settingsBackend(
        route('GET', '/backup/export', {
          text: BACKUP_TEXT,
          headers: {
            'Content-Disposition': `attachment; filename="${BACKUP_FILE_NAME}"`,
            [BACKUP_RECORD_COUNT_HEADER]: '2',
          },
        }),
      ),
    );
    await openSettings();

    await fireEvent.press(screen.getByText(t('backup.export.button')));

    expect(await screen.findByText(t('backup.export.done', { count: 2 }))).toBeOnTheScreen();
    const uri = `file:///cache/${BACKUP_FILE_NAME}`;
    expect(mockWrittenFiles.get(uri)).toBe(BACKUP_TEXT);
    expect(Sharing.shareAsync).toHaveBeenCalledWith(uri, {
      mimeType: 'application/json',
      dialogTitle: t('backup.export.shareTitle'),
    });
  });

  it('says so when the phone cannot share files', async () => {
    jest.mocked(Sharing.isAvailableAsync).mockResolvedValueOnce(false);
    mockApi(...settingsBackend(route('GET', '/backup/export', { text: BACKUP_TEXT })));
    await openSettings();

    await fireEvent.press(screen.getByText(t('backup.export.button')));

    expect(await screen.findByText(t('backup.export.shareUnavailable'))).toBeOnTheScreen();
  });

  it('imports a chosen file after confirmation and shows the report', async () => {
    const append = jest.spyOn(FormData.prototype, 'append');
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValueOnce({
      canceled: false,
      assets: [
        {
          uri: 'file:///cache/DocumentPicker/backup.json',
          name: 'backup.json',
          size: 1024,
          mimeType: 'application/json',
          lastModified: 0,
        },
      ],
    });
    const { calls } = mockApi(
      ...settingsBackend(
        route(
          'POST',
          '/backup/import',
          ok({
            imported: 3,
            duplicates: 1,
            invalid: 1,
            issues: [{ index: 4, reason: 'INVALID_FIELD', field: 'word' }],
          }),
        ),
      ),
    );
    await openSettings();

    await fireEvent.press(screen.getByText(t('backup.import.button')));
    await fireEvent.press(await screen.findByText(t('backup.import.confirmOk')));

    const report = await screen.findByText(t('backup.import.resultTitle'));
    expect(report).toBeOnTheScreen();
    expect(screen.getByLabelText(`${t('backup.import.imported')}: 3`)).toBeOnTheScreen();
    expect(screen.getByText(t('backup.import.issuesTitle', { count: 2 }))).toBeOnTheScreen();
    expect(calls.some((call) => call.method === 'POST' && call.path === '/backup/import')).toBe(
      true,
    );
    // Jest runs on Node, whose FormData turns React Native's file part into text, so the part is
    // checked where the app adds it.
    expect(append).toHaveBeenCalledWith('file', {
      uri: 'file:///cache/DocumentPicker/backup.json',
      name: 'backup.json',
      type: 'application/json',
    });
  });

  it('refuses a file over the size limit without uploading it', async () => {
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValueOnce({
      canceled: false,
      assets: [
        { uri: 'file:///big.json', name: 'big.json', size: 200 * 1024 * 1024, lastModified: 0 },
      ],
    });
    const { calls } = mockApi(...settingsBackend());
    await openSettings();

    await fireEvent.press(screen.getByText(t('backup.import.button')));

    expect(await screen.findByText(t('backup.import.tooLarge', { maxMb: 100 }))).toBeOnTheScreen();
    expect(calls.some((call) => call.path === '/backup/import')).toBe(false);
  });

  it('reports a rejected file and that nothing changed', async () => {
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///x.json', name: 'x.json', lastModified: 0 }],
    });
    mockApi(...settingsBackend(route('POST', '/backup/import', apiError(400, 'INVALID_BACKUP'))));
    await openSettings();

    await fireEvent.press(screen.getByText(t('backup.import.button')));
    await fireEvent.press(await screen.findByText(t('backup.import.confirmOk')));

    const dialog = await screen.findByText(t('backup.import.failedTitle'));
    expect(dialog).toBeOnTheScreen();
    expect(screen.getByText(t('backup.import.nothingChanged'))).toBeOnTheScreen();
    await waitFor(() => {
      expect(screen.queryByText(t('backup.import.running'))).toBeNull();
    });
  });
});
