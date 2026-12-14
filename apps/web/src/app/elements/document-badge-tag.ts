/**
 * The custom element's tag name, in a file with **no Angular imports on purpose**:
 * `register-document-badge.ts` pulls in `@angular/elements`, and the e2e suite imports
 * this constant from Node. Keeping it bare means one source of truth for the tag
 * string without dragging the framework into Playwright.
 */
export const DOCUMENT_BADGE_TAG = 'facttrail-document-badge';
