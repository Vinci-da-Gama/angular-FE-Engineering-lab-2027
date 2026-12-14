import { createServer } from 'node:http';

// 3700 is the default every other file assumes; PORT lets a port clash be resolved
// without editing code.
const PORT = Number(process.env.PORT ?? 3700);

const DOCUMENT_TYPES = ['Contract', 'Medical', 'Email', 'Financial'];
const DOCUMENT_STATUSES = ['Reviewed', 'Pending'];

// Mirror of TITLE_MIN_LENGTH / TITLE_MAX_LENGTH in
// apps/web/src/app/features/documents/document.model.ts. The client validates first; this
// is the second line of defence, and e2e/api-contract.spec.ts keeps the two copies honest.
const TITLE_MIN_LENGTH = 3;
const TITLE_MAX_LENGTH = 120;

let documents = [
  {
    id: 'd-001',
    title: 'Smith v Jones Contract',
    type: 'Contract',
    date: '2026-11-02',
    status: 'Reviewed',
  },
  {
    id: 'd-002',
    title: 'Medical Report',
    type: 'Medical',
    date: '2026-11-09',
    status: 'Pending',
  },
  {
    id: 'd-003',
    title: 'Email Correspondence',
    type: 'Email',
    date: '2026-11-15',
    status: 'Reviewed',
  },
  {
    id: 'd-004',
    title: 'Financial Statement',
    type: 'Financial',
    date: '2026-11-21',
    status: 'Pending',
  },
];

let nextId = 5;

function sendJson(res, statusCode, body) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error('body too large'));
      }
    });
    req.on('end', () => {
      if (raw === '') {
        resolve(null);
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function validate(doc) {
  const errors = [];
  const title = doc?.title;
  if (typeof title !== 'string' || title.trim() === '') {
    errors.push('title must be a non-empty string');
  } else if (title.trim().length < TITLE_MIN_LENGTH) {
    // Trimmed length, like the client's own validator: " a " is not a 3-character title.
    errors.push(`title must be at least ${TITLE_MIN_LENGTH} characters`);
  } else if (title.length > TITLE_MAX_LENGTH) {
    // Raw length, like Validators.maxLength: trailing spaces still count towards the limit.
    errors.push(`title must be at most ${TITLE_MAX_LENGTH} characters`);
  }
  if (!DOCUMENT_TYPES.includes(doc?.type)) {
    errors.push(`type must be one of: ${DOCUMENT_TYPES.join(', ')}`);
  }
  if (typeof doc?.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(doc.date)) {
    errors.push('date must be an ISO date string (YYYY-MM-DD)');
  }
  if (!DOCUMENT_STATUSES.includes(doc?.status)) {
    errors.push(`status must be one of: ${DOCUMENT_STATUSES.join(', ')}`);
  }
  return errors;
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (req.method === 'GET' && url.pathname === '/api/documents') {
    sendJson(res, 200, documents);
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/documents') {
    try {
      const doc = await readJsonBody(req);
      const errors = validate(doc);
      if (errors.length > 0) {
        sendJson(res, 400, { message: 'Validation failed', errors });
        return;
      }
      const created = {
        id: `d-${String(nextId++).padStart(3, '0')}`,
        ...doc,
      };
      documents.push(created);
      sendJson(res, 201, created);
    } catch {
      sendJson(res, 400, { message: 'Invalid JSON body' });
    }
    return;
  }

  sendJson(res, 404, { message: 'Not found' });
});

server.listen(PORT, () => {
  console.log(`Mock API listening on http://localhost:${PORT}`);
});
