import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Catch-all route. Keeps one `<h1>` and one landmark so the page stays navigable
 * for screen-reader and keyboard users, and offers a way back into the app.
 */
@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <section class="page" aria-labelledby="not-found-heading">
      <h1 id="not-found-heading">Page not found</h1>
      <p class="hint">That address does not match any page in this app.</p>
      <a class="link" routerLink="/documents">Go to the document list</a>
    </section>
  `,
  styles: `
    .page {
      max-width: 40rem;
      margin: 0 auto;
      padding: var(--ft-space-6) var(--ft-space-4);
    }

    .hint {
      color: var(--ft-color-text-muted);
    }

    .link {
      color: var(--ft-color-primary);
      font-weight: 600;
    }
  `,
})
export class NotFound {}
