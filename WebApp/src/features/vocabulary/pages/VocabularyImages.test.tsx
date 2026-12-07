import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { vocabularyFixture } from '@/test/fixtures.ts';
import { apiError, healthy, mockApi, ok, route } from '@/test/mockApi.ts';
import { currentLocation, renderApp } from '@/test/renderApp.tsx';

const IMAGE_URL = 'http://localhost:3000/api/v1/images/0193b1c2-0000-7000-8000-0000000000aa.png';
const apple = vocabularyFixture();
const appleWithImage = vocabularyFixture({ image: IMAGE_URL });

// applyAccept: false lets tests drop files the <input accept> would hide, to prove the picker
// validates them itself (users can bypass `accept` via "All files" in the dialog).
const user = userEvent.setup({ applyAccept: false });

const pngFile = () => new File(['png-bytes'], 'apple.png', { type: 'image/png' });

function fileInput(): HTMLInputElement {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (input === null) throw new Error('file input not rendered');
  return input;
}

/** Pastes instead of typing key by key: this test file is the slowest under parallel load. */
async function fillField(label: string, text: string) {
  await user.click(await screen.findByLabelText(label));
  await user.paste(text);
}

async function fillWord() {
  await fillField('English word', 'apple');
  await user.click(screen.getByLabelText('Word class'));
  await user.click(await screen.findByTitle('Noun'));
  await fillField('Vietnamese meaning', 'quả táo');
  await fillField('English meaning', 'a round fruit');
}

describe('Vocabulary images', () => {
  it('create: previews the chosen image, saves the word, then uploads the image', async () => {
    const { calls } = mockApi(
      healthy,
      route('POST', '/vocabularies', { status: 201, body: { data: apple } }),
      route('PUT', `/vocabularies/${apple.id}/image`, ok(appleWithImage)),
      route('GET', `/vocabularies/${apple.id}`, ok(appleWithImage)),
    );
    renderApp('/vocabulary/create');
    await fillWord();

    await user.upload(fileInput(), pngFile());
    expect(screen.getByAltText('Picture for “apple”').getAttribute('src')).toBe(
      'blob:test/apple.png',
    );
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(currentLocation.pathname).toBe(`/vocabulary/${apple.id}`);
    });
    const writes = calls.filter((call) => call.method !== 'GET');
    expect(writes.map((call) => `${call.method} ${call.path}`)).toEqual([
      'POST /vocabularies',
      `PUT /vocabularies/${apple.id}/image`,
    ]);
    const uploaded = writes[1]?.form?.get('image');
    expect(uploaded instanceof File && uploaded.name).toBe('apple.png');
    expect((await screen.findByAltText('Picture for “apple”')).getAttribute('src')).toBe(IMAGE_URL);
  });

  it.each([
    [
      'an unsupported type',
      new File(['<svg/>'], 'x.svg', { type: 'image/svg+xml' }),
      'Please choose a JPEG, PNG, WebP or GIF image.',
    ],
    [
      'a file over 5 MB',
      new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.png', { type: 'image/png' }),
      'This image is too large. The maximum is 5 MB.',
    ],
  ])('rejects %s in the browser, before any upload', async (_name, file, message) => {
    const { calls } = mockApi(healthy);
    renderApp('/vocabulary/create');
    await screen.findByLabelText('English word');

    await user.upload(fileInput(), file);

    expect((await screen.findByRole('alert')).textContent).toBe(message);
    expect(screen.queryByAltText(/Picture for/)).toBeNull();
    expect(calls.some((call) => call.method === 'PUT')).toBe(false);
  });

  it('if the image upload fails, explains that the word was saved and opens the edit page', async () => {
    mockApi(
      healthy,
      route('POST', '/vocabularies', { status: 201, body: { data: apple } }),
      route('PUT', `/vocabularies/${apple.id}/image`, apiError(415, 'IMAGE_INVALID_TYPE')),
      route('GET', `/vocabularies/${apple.id}`, ok(apple)),
    );
    renderApp('/vocabulary/create');
    await fillWord();

    await user.upload(fileInput(), pngFile());
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText(
        '“apple” was saved, but its image could not be saved: This file is not a supported image. Use JPEG, PNG, WebP or GIF.',
      ),
    ).toBeTruthy();
    await waitFor(() => {
      expect(currentLocation.pathname).toBe(`/vocabulary/${apple.id}/edit`);
    });
  });

  it('edit: removing the saved image sends PATCH, then DELETE …/image', async () => {
    let current = appleWithImage;
    const { calls } = mockApi(
      healthy,
      route('GET', `/vocabularies/${apple.id}`, () => ok(current)),
      route('PATCH', `/vocabularies/${apple.id}`, () => ok(current)),
      route('DELETE', `/vocabularies/${apple.id}/image`, () => {
        current = apple;
        return ok(apple);
      }),
    );
    renderApp(`/vocabulary/${apple.id}/edit`);

    expect(await screen.findByAltText('Picture for “apple”')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Remove image/ }));
    expect(screen.queryByAltText('Picture for “apple”')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(currentLocation.pathname).toBe(`/vocabulary/${apple.id}`);
    });
    expect(
      calls.filter((call) => call.method !== 'GET').map((call) => `${call.method} ${call.path}`),
    ).toEqual([`PATCH /vocabularies/${apple.id}`, `DELETE /vocabularies/${apple.id}/image`]);
  });

  it('edit: discarding a newly chosen file on a word without image changes nothing', async () => {
    const { calls } = mockApi(
      healthy,
      route('GET', `/vocabularies/${apple.id}`, ok(apple)),
      route('PATCH', `/vocabularies/${apple.id}`, ok(apple)),
    );
    renderApp(`/vocabulary/${apple.id}/edit`);
    await screen.findByDisplayValue('apple');

    await user.upload(fileInput(), pngFile());
    await user.click(screen.getByRole('button', { name: /Remove image/ }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(currentLocation.pathname).toBe(`/vocabulary/${apple.id}`);
    });
    expect(calls.filter((call) => call.method !== 'GET' && call.method !== 'PATCH')).toEqual([]);
  });
});

describe('Word detail: image and dictionary links', () => {
  it('shows the image and opens Oxford/Cambridge in a new tab', async () => {
    const lookAfter = vocabularyFixture({ word: 'look after', image: IMAGE_URL });
    mockApi(healthy, route('GET', `/vocabularies/${lookAfter.id}`, ok(lookAfter)));
    renderApp(`/vocabulary/${lookAfter.id}`);

    expect((await screen.findByAltText('Picture for “look after”')).getAttribute('src')).toBe(
      IMAGE_URL,
    );
    const oxford = screen.getByRole('link', { name: /Oxford Learner's Dictionary/ });
    const cambridge = screen.getByRole('link', { name: /Cambridge Dictionary/ });

    expect(oxford.getAttribute('href')).toBe(
      'https://www.oxfordlearnersdictionaries.com/search/english/?q=look%20after',
    );
    expect(cambridge.getAttribute('href')).toBe(
      'https://dictionary.cambridge.org/search/direct/?datasetsearch=english&q=look%20after',
    );
    for (const link of [oxford, cambridge]) {
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    }
  });

  it('shows no image area when the word has none', async () => {
    mockApi(healthy, route('GET', `/vocabularies/${apple.id}`, ok(apple)));
    renderApp(`/vocabulary/${apple.id}`);

    await screen.findByRole('heading', { level: 2, name: 'apple' });
    expect(screen.queryByAltText(/Picture for/)).toBeNull();
  });
});
