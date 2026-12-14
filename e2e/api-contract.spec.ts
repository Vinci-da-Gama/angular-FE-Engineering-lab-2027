import { expect, test } from '@playwright/test';
import {
  DOCUMENT_STATUSES,
  DOCUMENT_TYPES,
  TITLE_MAX_LENGTH,
  TITLE_MIN_LENGTH,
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

/**
 * The title limits are the one rule the mock API has to restate: it is plain Node and cannot
 * import the TypeScript constants. These assertions tie the two copies together — a title of
 * exactly the client's maximum must be accepted, one character more must be rejected.
 */
test('the mock API enforces the same title limits as the client', async ({ request }, testInfo) => {
  const base = {
    type: DOCUMENT_TYPES[0],
    date: VALID_FORM_DATE,
    status: DOCUMENT_STATUSES[0],
  };

  const longest = await request.post('/api/documents', {
    data: {
      ...base,
      title: `${uniqueTitle('', testInfo)}`
        .padEnd(TITLE_MAX_LENGTH, 'x')
        .slice(0, TITLE_MAX_LENGTH),
    },
  });
  expect(longest.status(), `a ${TITLE_MAX_LENGTH}-character title must be accepted`).toBe(201);

  const tooLong = await request.post('/api/documents', {
    data: { ...base, title: 'x'.repeat(TITLE_MAX_LENGTH + 1) },
  });
  expect(tooLong.status(), 'one character more must be rejected').toBe(400);
  expect(await tooLong.text()).toContain(`at most ${TITLE_MAX_LENGTH} characters`);

  const tooShort = await request.post('/api/documents', {
    data: { ...base, title: ' a ' },
  });
  expect(tooShort.status(), 'a title shorter than the minimum must be rejected').toBe(400);
  expect(await tooShort.text()).toContain(`at least ${TITLE_MIN_LENGTH} characters`);
});
