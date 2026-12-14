import { InjectionToken } from '@angular/core';

/**
 * Origin + path prefix the API lives under, without a trailing slash.
 *
 * Defaults to a relative `/api`, which the dev server proxies to the mock API. A
 * deployed SSR server has no such proxy, so `app.config.server.ts` overrides this
 * from `process.env['API_BASE_URL']`; that keeps the URL out of the components.
 */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => '/api',
});
