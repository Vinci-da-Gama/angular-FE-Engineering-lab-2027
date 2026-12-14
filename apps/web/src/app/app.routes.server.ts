import { RenderMode, ServerRoute } from '@angular/ssr';

// Tells the SSR server how to render each route: `**` prerenders every route to
// static HTML at build time (SSG = Static Site Generation). Used by app.config.server.ts.
export const serverRoutes: ServerRoute[] = [
  {
    path: 'documents',
    renderMode: RenderMode.Server,
  },
  {
    path: '**',
    renderMode: RenderMode.Prerender,
  },
];
