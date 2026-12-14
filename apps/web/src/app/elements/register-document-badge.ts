import type { Injector } from '@angular/core';
import { DocumentBadge } from './document-badge';
import { DOCUMENT_BADGE_TAG } from './document-badge-tag';

// Re-exported so existing imports keep working; the string itself lives in a module
// with no Angular imports, which is what lets the e2e suite import it too.
export { DOCUMENT_BADGE_TAG };

/**
 * Registers the badge custom element. Returns true only when it actually defined
 * the tag in this call.
 *
 * `@angular/elements` extends `HTMLElement` at module scope, so importing it
 * statically crashes Node during SSR ("HTMLElement is not defined"). It is
 * therefore loaded with a dynamic import, and only after the browser/platform
 * guard below.
 */
export async function registerDocumentBadge(injector: Injector): Promise<boolean> {
  if (typeof customElements === 'undefined') {
    return false;
  }
  if (customElements.get(DOCUMENT_BADGE_TAG)) {
    return false;
  }

  const { createCustomElement } = await import('@angular/elements');

  // Re-check after the await: concurrent callers may have registered meanwhile,
  // and defining the same tag twice throws NotSupportedError.
  if (customElements.get(DOCUMENT_BADGE_TAG)) {
    return false;
  }

  customElements.define(DOCUMENT_BADGE_TAG, createCustomElement(DocumentBadge, { injector }));
  return true;
}
