import { expect, test } from '@playwright/test';
import {
  DOCUMENT_STATUSES,
  DOCUMENT_TYPES,
} from '../apps/web/src/app/features/documents/document.model';
import { VALID_FORM_DATE, uniqueTitle } from './helpers';

/**
 * The mock API is plain Node and keeps its own copy of the vocabulary, so the two copies
 * can drift. These assertions are the guard: the server must accept every value the
 * client can send, and reject every value the client could not render.
 */
test('the mock API accepts every document type the client knows', async ({ request }, testInfo) => {
  for (const type of DOCUMENT_TYPES) {
    const response = await request.post('/api/documents', {
      data: {
        title: uniqueTitle(`Type ${type}`, testInfo),
        type,
        date: VALID_FORM_DATE,
        status: DOCUMENT_STATUSES[0],
      },
    });
    expect(response.status(), `type "${type}"`).toBe(201);
  }
});

test('the mock API accepts every document status the client knows', async ({
  request,
}, testInfo) => {
  for (const status of DOCUMENT_STATUSES) {
    const response = await request.post('/api/documents', {
      data: {
        title: uniqueTitle(`Status ${status}`, testInfo),
        type: DOCUMENT_TYPES[0],
        date: VALID_FORM_DATE,
        status,
      },
    });
    expect(response.status(), `status "${status}"`).toBe(201);
  }
});

test('the mock API rejects a type or status the client does not know', async ({
  request,
}, testInfo) => {
  const unknownType = await request.post('/api/documents', {
    data: {
      title: uniqueTitle('Unknown type', testInfo),
      type: 'Invoice',
      date: VALID_FORM_DATE,
      status: DOCUMENT_STATUSES[0],
    },
  });
  expect(unknownType.status()).toBe(400);

  const unknownStatus = await request.post('/api/documents', {
    data: {
      title: uniqueTitle('Unknown status', testInfo),
      type: DOCUMENT_TYPES[0],
      date: VALID_FORM_DATE,
      status: 'Archived',
    },
  });
  expect(unknownStatus.status()).toBe(400);
});

test('every document the mock API returns is renderable by the client', async ({ request }) => {
  const response = await request.get('/api/documents');
  expect(response.status()).toBe(200);

  const documents: unknown = await response.json();
  expect(Array.isArray(documents)).toBe(true);

  for (const document of documents as { type: string; status: string }[]) {
    expect(DOCUMENT_TYPES as readonly string[], `type "${document.type}"`).toContain(document.type);
    expect(DOCUMENT_STATUSES as readonly string[], `status "${document.status}"`).toContain(
      document.status,
    );
  }
});
