import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'documents',
    loadComponent: () => import('./features/documents/documents-page').then((m) => m.DocumentsPage),
  },
];
