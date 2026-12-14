import { Signal, computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { LegalDocument } from './document.model';
import { DocumentsPage } from './documents-page';
import { DocumentsStore } from './documents.store';

interface FakeStore {
  documents: Signal<LegalDocument[]>;
  documentCount: Signal<number>;
  loading: Signal<boolean>;
  error: Signal<string | null>;
  loadDocuments: ReturnType<typeof vi.fn>;
  addDocument: ReturnType<typeof vi.fn>;
}

const docs: LegalDocument[] = [
  {
    id: 'd-001',
    title: 'Smith v Jones Contract',
    type: 'Contract',
    date: '2026-11-02',
    status: 'Reviewed',
  },
  {
    id: 'd-002',
    title: 'Medical Report',
    type: 'Medical',
    date: '2026-11-09',
    status: 'Pending',
  },
  {
    id: 'd-003',
    title: 'Email Correspondence',
    type: 'Email',
    date: '2026-11-15',
    status: 'Reviewed',
  },
];

describe('DocumentsPage', () => {
  function setup(
    options: {
      documents?: LegalDocument[];
      loading?: boolean;
      error?: string | null;
    } = {},
  ): { fixture: ComponentFixture<DocumentsPage>; component: DocumentsPage; store: FakeStore } {
    const documents = signal(options.documents ?? docs);
    const store: FakeStore = {
      documents,
      documentCount: computed(() => documents().length),
      loading: signal(options.loading ?? false),
      error: signal(options.error ?? null),
      loadDocuments: vi.fn(() => Promise.resolve()),
      addDocument: vi.fn(() => Promise.resolve(true)),
    };

    TestBed.configureTestingModule({
      imports: [DocumentsPage],
      providers: [{ provide: DocumentsStore, useValue: store }],
    });

    const fixture = TestBed.createComponent(DocumentsPage);
    return { fixture, component: fixture.componentInstance, store };
  }

  function text(fixture: ComponentFixture<DocumentsPage>): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('search filters by title, case-insensitive', () => {
    const { component } = setup();
    component.query.set('contract');
    expect(component.filteredDocuments().map((d) => d.id)).toEqual(['d-001']);
  });

  it('type filter keeps only matching type and "All" restores everything', () => {
    const { component } = setup();
    component.selectedType.set('Medical');
    expect(component.filteredDocuments().map((d) => d.id)).toEqual(['d-002']);
    component.selectedType.set('All');
    expect(component.filteredDocuments().map((d) => d.id)).toEqual(['d-001', 'd-002', 'd-003']);
  });

  it('search and type filter combine to an intersection', () => {
    const { component } = setup();
    component.query.set('report');
    component.selectedType.set('Medical');
    expect(component.filteredDocuments().map((d) => d.id)).toEqual(['d-002']);
  });

  it('shows the form after clicking "Add document" and hides it on closed', () => {
    const { fixture } = setup();
    fixture.detectChanges();

    const addButton = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    addButton.click();
    fixture.detectChanges();

    let formDebug = fixture.debugElement.query(By.css('app-document-form'));
    expect(formDebug).toBeTruthy();

    formDebug.componentInstance.closed.emit();
    fixture.detectChanges();

    formDebug = fixture.debugElement.query(By.css('app-document-form'));
    expect(formDebug).toBeNull();
  });

  it('shows the loading state and no cards when loading with no documents', () => {
    const { fixture } = setup({ documents: [], loading: true });
    fixture.detectChanges();

    expect(text(fixture)).toContain('Loading documents...');
    expect(fixture.debugElement.query(By.css('app-document-card'))).toBeNull();
    const grid = fixture.nativeElement.querySelector('.documents-grid') as HTMLElement;
    expect(grid.getAttribute('aria-busy')).toBe('true');
  });

  it('keeps showing the list (no skeleton) while adding a document', () => {
    const { fixture } = setup({ documents: docs, loading: true });
    fixture.detectChanges();

    expect(fixture.debugElement.queryAll(By.css('app-document-card')).length).toBe(3);
    expect(fixture.nativeElement.querySelector('.skeleton-card')).toBeNull();
    expect(text(fixture)).not.toContain('Loading documents...');
  });

  it('shows an error banner with Retry when the form is closed', () => {
    const { fixture, store } = setup({ error: 'Failed to load documents.' });
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('Failed to load documents.');

    const retry = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.trim() === 'Retry');
    expect(retry).toBeTruthy();

    store.loadDocuments.mockClear();
    retry?.click();
    expect(store.loadDocuments).toHaveBeenCalledTimes(1);
  });

  it('does not show the page error banner while the form is open', () => {
    const { fixture, component } = setup({ error: 'Failed to add document.' });
    component.isFormOpen.set(true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.alert')).toBeNull();
  });

  it('does not claim "Showing 0 of 0 documents" underneath a load error', () => {
    const { fixture } = setup({ documents: [], error: 'Failed to load documents.' });
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('[role="alert"]')).toBeTruthy();
    expect(root.textContent).not.toContain('Showing 0 of 0 documents');
  });

  it('shows the no-documents empty state', () => {
    const { fixture } = setup({ documents: [] });
    fixture.detectChanges();

    expect(text(fixture)).toContain('No documents yet.');
    expect(text(fixture)).toContain('Use Add document to create one.');
  });

  it('shows the no-matches state and clears filters', () => {
    const { fixture, component } = setup();
    fixture.detectChanges();

    component.query.set('zzzz-no-match');
    fixture.detectChanges();

    expect(text(fixture)).toContain('No documents match your search.');

    const clear = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.trim() === 'Clear filters');
    clear?.click();
    fixture.detectChanges();

    expect(component.query()).toBe('');
    expect(component.selectedType()).toBe('All');
    expect(fixture.debugElement.queryAll(By.css('app-document-card')).length).toBe(3);
  });

  it('renders the card title, type, status and date', () => {
    const { fixture } = setup({
      documents: [
        {
          id: 'd-001',
          title: 'Smith v Jones Contract',
          type: 'Contract',
          date: '2026-12-14',
          status: 'Reviewed',
        },
      ],
    });
    fixture.detectChanges();

    const card = fixture.nativeElement.querySelector('app-document-card') as HTMLElement;
    expect(card.querySelector('h3')?.textContent).toContain('Smith v Jones Contract');
    expect(card.textContent).toContain('Contract');
    expect(card.textContent).toContain('Reviewed');
    const time = card.querySelector('time') as HTMLTimeElement;
    expect(time.getAttribute('datetime')).toBe('2026-12-14');
  });

  it('renders the date in UTC regardless of the local time zone', () => {
    const { fixture } = setup({
      documents: [
        {
          id: 'd-001',
          title: 'Edge Day Document',
          type: 'Contract',
          date: '2026-12-14',
          status: 'Reviewed',
        },
      ],
    });
    fixture.detectChanges();

    const time = fixture.nativeElement.querySelector('time') as HTMLTimeElement;
    expect(time.textContent?.trim()).toBe('Dec 14, 2026');
  });
});
