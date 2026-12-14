import type { ApplicationRef } from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { DOCUMENT_BADGE_TAG, registerDocumentBadge } from './register-document-badge';

describe('DocumentBadge custom element', () => {
  const mounted: HTMLElement[] = [];
  let appRef: ApplicationRef;

  // One long-lived application per file: the custom element registry is global, so
  // the tag can only be defined once, and its injector must outlive each test.
  beforeAll(async () => {
    appRef = await createApplication();
    await registerDocumentBadge(appRef.injector);
  });

  afterAll(() => {
    appRef.destroy();
  });

  afterEach(() => {
    while (mounted.length > 0) {
      mounted.pop()?.remove();
    }
  });

  function mount(status?: string): HTMLElement {
    const el = document.createElement(DOCUMENT_BADGE_TAG);
    if (status !== undefined) {
      el.setAttribute('status', status);
    }
    document.body.append(el);
    mounted.push(el);
    return el;
  }

  function shadowOf(el: HTMLElement): ShadowRoot {
    const root = el.shadowRoot;
    if (!root) {
      throw new Error('expected a shadow root');
    }
    return root;
  }

  function badgeOf(el: HTMLElement): HTMLElement {
    const badge = shadowOf(el).querySelector('.badge');
    if (!(badge instanceof HTMLElement)) {
      throw new Error('expected a .badge element');
    }
    return badge;
  }

  it('registers the tag', () => {
    expect(customElements.get(DOCUMENT_BADGE_TAG)).toBeDefined();
  });

  it('does not register twice and returns false', async () => {
    const second = await registerDocumentBadge(appRef.injector);
    expect(second).toBe(false);
    expect(customElements.get(DOCUMENT_BADGE_TAG)).toBeDefined();
  });

  it('attaches an open shadow root', async () => {
    const el = mount('Reviewed');
    await vi.waitFor(() => expect(shadowOf(el).mode).toBe('open'));
  });

  it('renders Reviewed with the reviewed class', async () => {
    const el = mount('Reviewed');
    await vi.waitFor(() => {
      expect(badgeOf(el).textContent?.trim()).toBe('Reviewed');
      expect(badgeOf(el).classList.contains('badge--reviewed')).toBe(true);
    });
  });

  it('renders Pending with the pending class', async () => {
    const el = mount('Pending');
    await vi.waitFor(() => {
      expect(badgeOf(el).textContent?.trim()).toBe('Pending');
      expect(badgeOf(el).classList.contains('badge--pending')).toBe(true);
    });
  });

  it('updates when the status attribute changes', async () => {
    const el = mount('Reviewed');
    await vi.waitFor(() => expect(badgeOf(el).textContent?.trim()).toBe('Reviewed'));

    el.setAttribute('status', 'Pending');
    await vi.waitFor(() => expect(badgeOf(el).textContent?.trim()).toBe('Pending'));
  });

  it('renders Unknown when status is missing', async () => {
    const el = mount();
    await vi.waitFor(() => {
      expect(badgeOf(el).textContent?.trim()).toBe('Unknown');
      expect(badgeOf(el).classList.contains('badge--unknown')).toBe(true);
    });
  });

  it('trims and ignores case, and falls back to Unknown for invalid values', async () => {
    const lower = mount('reviewed ');
    await vi.waitFor(() => expect(badgeOf(lower).textContent?.trim()).toBe('Reviewed'));

    const invalid = mount('invalid');
    await vi.waitFor(() => expect(badgeOf(invalid).textContent?.trim()).toBe('Unknown'));
  });
});
