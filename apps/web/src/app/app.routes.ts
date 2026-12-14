import { Routes } from '@angular/router';

export const routes: Routes = [
  // The root URL is the one most people type first: send it to the list instead of
  // rendering an empty outlet.
  { path: '', pathMatch: 'full', redirectTo: 'documents' },
  {
    path: 'documents',
    title: 'Document Review — FactTrail',
    loadComponent: () => import('./features/documents/documents-page').then((m) => m.DocumentsPage),
  },
  // Unknown paths get a real page, not the router's silent empty outlet.
  {
    path: '**',
    title: 'Page not found — FactTrail',
    loadComponent: () => import('./features/not-found/not-found').then((m) => m.NotFound),
  },
];
