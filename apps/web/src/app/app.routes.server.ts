import { RenderMode, ServerRoute } from '@angular/ssr';

// Tells the SSR server how to render each route. Both routes are server rendered:
// `/documents` needs a request to fetch its data, and the catch-all must answer with
// the app's own 404 page. A `**` Prerender entry was tried first and produced zero
// static routes, which left `/` and every unknown path to the bare server 404.
export const serverRoutes: ServerRoute[] = [
  {
    path: 'documents',
    renderMode: RenderMode.Server,
  },
  {
    path: '**',
    renderMode: RenderMode.Server,
  },
];
