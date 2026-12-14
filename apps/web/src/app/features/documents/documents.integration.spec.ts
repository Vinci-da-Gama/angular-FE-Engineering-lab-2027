import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { DocumentForm } from './document-form';
import { DocumentsPage } from './documents-page';
import { DOCUMENTS, makeDocument } from './testing/documents.fixtures';

/**
 * Integration tests: the real DocumentsStore and the real DocumentApiService are used.
 * Only the HTTP backend is replaced, so these exercise the whole path from a request
 * to what the user actually sees.
 */
describe('DocumentsPage integration', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  function create(): ComponentFixture<DocumentsPage> {
    const fixture = TestBed.createComponent(DocumentsPage);
    fixture.detectChanges();
    return fixture;
  }

  async function settle(fixture: ComponentFixture<unknown>): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function text(fixture: ComponentFixture<unknown>): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  function cards(fixture: ComponentFixture<unknown>): HTMLElement[] {
    return Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll(
        'ul[aria-label="Documents"] app-document-card',
      ) as NodeListOf<HTMLElement>,
    );
  }

  function button(fixture: ComponentFixture<unknown>, label: string): HTMLButtonElement {
    const found = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll(
        'button',
      ) as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.trim() === label);
    if (!found) {
      throw new Error(`button not found: ${label}`);
    }
    return found;
  }

  function formOf(fixture: ComponentFixture<unknown>): DocumentForm {
    const debug = fixture.debugElement.query(By.directive(DocumentForm));
    if (!debug) {
      throw new Error('document form is not rendered');
    }
    return debug.componentInstance as DocumentForm;
  }

  async function openFormWithDocuments(
    fixture: ComponentFixture<DocumentsPage>,
  ): Promise<DocumentForm> {
    button(fixture, 'Add document').click();
    fixture.detectChanges();
    return formOf(fixture);
  }

  it('renders the documents returned by the API', async () => {
    const fixture = create();
    http.expectOne('/api/documents').flush(DOCUMENTS);
    await settle(fixture);

    const rendered = cards(fixture);
    expect(rendered.length).toBe(DOCUMENTS.length);
    expect(text(fixture)).toContain('Smith v Jones Contract');
    expect(text(fixture)).toContain('Showing 3 of 3 documents');
  });

  it('shows the loading state until the request resolves', async () => {
    const fixture = create();
    expect(text(fixture)).toContain('Loading documents...');

    http.expectOne('/api/documents').flush(DOCUMENTS);
    await settle(fixture);

    expect(text(fixture)).not.toContain('Loading documents...');
    expect(cards(fixture).length).toBe(DOCUMENTS.length);
  });

  it('shows an error, retries, then renders the list', async () => {
    const fixture = create();
    http
      .expectOne('/api/documents')
      .flush('boom', { status: 500, statusText: 'Internal Server Error' });
    await settle(fixture);

    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeTruthy();
    expect(text(fixture)).toContain('Failed to load documents.');

    button(fixture, 'Retry').click();
    fixture.detectChanges();

    const retry = http.expectOne('/api/documents');
    expect(retry.request.method).toBe('GET');
    retry.flush(DOCUMENTS);
    await settle(fixture);

    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    expect(cards(fixture).length).toBe(DOCUMENTS.length);
  });

  it('shows the empty state when the API returns no documents', async () => {
    const fixture = create();
    http.expectOne('/api/documents').flush([]);
    await settle(fixture);

    expect(text(fixture)).toContain('No documents yet.');
    expect(cards(fixture).length).toBe(0);
  });

  it('filters by search text and type, and clears the filters', async () => {
    const fixture = create();
    http.expectOne('/api/documents').flush(DOCUMENTS);
    await settle(fixture);

    const root = fixture.nativeElement as HTMLElement;
    const search = root.querySelector('#search-documents') as HTMLInputElement;

    search.value = 'medical';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(cards(fixture).length).toBe(1);
    expect(text(fixture)).toContain('Medical Report');

    search.value = '';
    search.dispatchEvent(new Event('input'));
    const typeFilter = root.querySelector('#filter-by-type') as HTMLSelectElement;
    typeFilter.value = 'Contract';
    typeFilter.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(cards(fixture).length).toBe(1);
    expect(text(fixture)).toContain('Smith v Jones Contract');

    search.value = 'zzzz-no-match';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(text(fixture)).toContain('No documents match your search.');

    button(fixture, 'Clear filters').click();
    fixture.detectChanges();
    expect(cards(fixture).length).toBe(DOCUMENTS.length);
  });

  it('creates a document through the form and the store', async () => {
    const fixture = create();
    http.expectOne('/api/documents').flush(DOCUMENTS);
    await settle(fixture);

    const form = await openFormWithDocuments(fixture);
    form.form.setValue({
      title: '  Integration Doc  ',
      type: 'Contract',
      date: '2026-12-20',
      status: 'Pending',
    });
    fixture.detectChanges();

    const submitted = form.onSubmit();
    const post = http.expectOne('/api/documents');
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({
      title: 'Integration Doc',
      type: 'Contract',
      date: '2026-12-20',
      status: 'Pending',
    });

    post.flush(makeDocument({ id: 'd-999', title: 'Integration Doc' }), {
      status: 201,
      statusText: 'Created',
    });
    await submitted;
    await settle(fixture);

    expect(cards(fixture).length).toBe(DOCUMENTS.length + 1);
    expect(text(fixture)).toContain('Integration Doc');
    expect(fixture.debugElement.query(By.directive(DocumentForm))).toBeNull();
  });

  it('keeps the form open with its values when creation fails', async () => {
    const fixture = create();
    http.expectOne('/api/documents').flush(DOCUMENTS);
    await settle(fixture);

    const form = await openFormWithDocuments(fixture);
    form.form.setValue({
      title: 'Rejected Doc',
      type: 'Contract',
      date: '2026-12-20',
      status: 'Pending',
    });
    fixture.detectChanges();

    const submitted = form.onSubmit();
    http
      .expectOne('/api/documents')
      .flush('boom', { status: 500, statusText: 'Internal Server Error' });
    await submitted;
    await settle(fixture);

    expect(fixture.debugElement.query(By.directive(DocumentForm))).toBeTruthy();
    expect(form.form.controls.title.value).toBe('Rejected Doc');
    expect(text(fixture)).toContain('Failed to add document.');
    expect(cards(fixture).length).toBe(DOCUMENTS.length);
  });

  it('sends only one POST when submitted twice while pending', async () => {
    const fixture = create();
    http.expectOne('/api/documents').flush(DOCUMENTS);
    await settle(fixture);

    const form = await openFormWithDocuments(fixture);
    form.form.setValue({
      title: 'Once Only',
      type: 'Contract',
      date: '2026-12-20',
      status: 'Pending',
    });
    fixture.detectChanges();

    const first = form.onSubmit();
    const second = form.onSubmit();

    const posts = http.match((request) => request.method === 'POST');
    expect(posts.length).toBe(1);

    posts[0].flush(makeDocument({ id: 'd-998', title: 'Once Only' }), {
      status: 201,
      statusText: 'Created',
    });
    await Promise.all([first, second]);
    await settle(fixture);

    expect(cards(fixture).length).toBe(DOCUMENTS.length + 1);
  });

  it('keeps the existing cards on screen while a new document is being created', async () => {
    const fixture = create();
    http.expectOne('/api/documents').flush(DOCUMENTS);
    await settle(fixture);

    const form = await openFormWithDocuments(fixture);
    form.form.setValue({
      title: 'In Flight',
      type: 'Contract',
      date: '2026-12-20',
      status: 'Pending',
    });
    fixture.detectChanges();

    const submitted = form.onSubmit();
    fixture.detectChanges();

    expect(cards(fixture).length).toBe(DOCUMENTS.length);
    expect(fixture.nativeElement.querySelector('.skeleton-card')).toBeNull();
    expect(text(fixture)).not.toContain('Loading documents...');

    http.expectOne('/api/documents').flush(makeDocument({ id: 'd-997', title: 'In Flight' }), {
      status: 201,
      statusText: 'Created',
    });
    await submitted;
    await settle(fixture);
  });
});
