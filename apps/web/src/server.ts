import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';

const browserDistFolder = join(import.meta.dirname, '../browser');

/**
 * Hosts the SSR engine will answer for. `angular.json` allow-lists localhost for
 * local smoke runs; a deployment adds its own hostnames here rather than turning
 * the check off — an unchecked Host header is the classic SSR host-poisoning hole.
 */
const allowedHosts = (process.env['ALLOWED_HOSTS'] ?? '')
  .split(',')
  .map((host) => host.trim())
  .filter((host) => host !== '');

const apiBaseUrl = process.env['API_BASE_URL'] ?? '/api';

/**
 * Content-Security-Policy connect-src: the API origin when it is absolute, so a
 * deployment that puts the API on another host does not have to edit this file.
 */
const connectSources = ["'self'"];
if (/^https?:\/\//i.test(apiBaseUrl)) {
  connectSources.push(new URL(apiBaseUrl).origin);
}

const securityHeaders: Record<string, string> = {
  'Content-Security-Policy': [
    "default-src 'self'",
    // Angular's SSR bootstrap (event dispatch contract + event replay) emits inline
    // scripts, and CSP blocks them under a bare 'self' — verified: hydration stalled
    // with three violations. A per-request nonce or `security.autoCsp` hashes is the
    // stricter follow-up; until then inline scripts stay allowed here and nowhere else.
    "script-src 'self' 'unsafe-inline'",
    // Angular injects component styles at runtime in development builds.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src ${connectSources.join(' ')}`,
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

const app = express();
const angularApp = new AngularNodeAppEngine(allowedHosts.length > 0 ? { allowedHosts } : undefined);

/** Flipped by the shutdown signal handlers; `/readyz` reports it. */
let draining = false;

app.disable('x-powered-by');
app.use((_req, res, next) => {
  for (const [name, value] of Object.entries(securityHeaders)) {
    res.setHeader(name, value);
  }
  next();
});

/** Liveness probe: cheap, no Angular render, no API call. */
app.get('/healthz', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

/**
 * Readiness probe. Liveness says "the process is alive"; readiness says "send me
 * traffic". They differ while shutting down: the socket is still open and
 * `/healthz` still answers, but a load balancer should stop routing here.
 */
app.get('/readyz', (_req, res) => {
  if (draining) {
    res.status(503).json({ status: 'draining' });
    return;
  }
  res.status(200).json({ status: 'ready' });
});

/** Serve static files from /browser */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/** Handle all other requests by rendering the Angular application. */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) => (response ? writeResponseToNodeResponse(response, res) : next()))
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  const server = app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });

  // Let an orchestrator stop the container: report not-ready first, keep serving for a
  // short grace window so the load balancer can observe `/readyz` → 503 and stop sending
  // traffic, then stop listening and let in-flight responses finish.
  const shutdown = (): void => {
    if (draining) {
      return;
    }
    draining = true;
    const graceMs = Number(process.env['SHUTDOWN_GRACE_MS'] ?? 3000);
    setTimeout(
      () => {
        server.close(() => process.exit(0));
        server.closeIdleConnections();
      },
      Number.isFinite(graceMs) && graceMs >= 0 ? graceMs : 3000,
    ).unref();
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
