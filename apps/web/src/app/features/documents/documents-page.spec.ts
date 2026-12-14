import { Signal, computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { LegalDocument } from './document.model';
import { DocumentsPage } from './documents-page';
import { DocumentsStore } from './documents.store';

interface FakeStore {
  documents: Signal<LegalDocument[]>;
  documentCount: Signal<number>;
  loadingList: Signal<boolean>;
  listError: Signal<string | null>;
  saving: Signal<boolean>;
  saveError: Signal<string | null>;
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
      loadingList?: boolean;
      listError?: string | null;
      saving?: boolean;
      saveError?: string | null;
    } = {},
  ): { fixture: ComponentFixture<DocumentsPage>; component: DocumentsPage; store: FakeStore } {
    const documents = signal(options.documents ?? docs);
    const store: FakeStore = {
      documents,
      documentCount: computed(() => documents().length),
      loadingList: signal(options.loadingList ?? false),
      listError: signal(options.listError ?? null),
      saving: signal(options.saving ?? false),
      saveError: signal(options.saveError ?? null),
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
    const { fixture } = setup({ documents: [], loadingList: true });
    fixture.detectChanges();

    expect(text(fixture)).toContain('Loading documents...');
    expect(fixture.debugElement.query(By.css('app-document-card'))).toBeNull();
    const grid = fixture.nativeElement.querySelector('.documents-grid') as HTMLElement;
    expect(grid.getAttribute('aria-busy')).toBe('true');
  });

  it('keeps showing the list (no skeleton) while the list is reloading', () => {
    const { fixture } = setup({ documents: docs, loadingList: true });
    fixture.detectChanges();

    expect(fixture.debugElement.queryAll(By.css('app-document-card')).length).toBe(3);
    expect(fixture.nativeElement.querySelector('.skeleton-card')).toBeNull();
    expect(text(fixture)).not.toContain('Loading documents...');
  });

  it('never swaps the list for skeletons because a save is in flight', () => {
    const { fixture } = setup({ documents: docs, saving: true });
    fixture.detectChanges();

    expect(fixture.debugElement.queryAll(By.css('app-document-card')).length).toBe(3);
    expect(fixture.nativeElement.querySelector('.skeleton-card')).toBeNull();
    expect(text(fixture)).not.toContain('Loading documents...');
  });

  it('shows an error banner with Retry when the form is closed', () => {
    const { fixture, store } = setup({ listError: 'Failed to load documents.' });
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

  it('shows the list error banner even while the form is open', () => {
    // With the two halves split, a list error is about the list — the form being open
    // has nothing to do with it, so no suppression rule applies any more.
    const { fixture, component } = setup({ listError: 'Failed to load documents.' });
    component.isFormOpen.set(true);
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('Failed to load documents.');
  });

  it('does not put a save error in the page banner — the form owns that message', () => {
    const { fixture } = setup({ saveError: 'Failed to add document.' });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.alert')).toBeNull();
    expect(text(fixture)).not.toContain('Failed to add document.');
  });

  it('does not claim "Showing 0 of 0 documents" underneath a load error', () => {
    const { fixture } = setup({ documents: [], listError: 'Failed to load documents.' });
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
