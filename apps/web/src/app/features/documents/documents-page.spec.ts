import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LegalDocument } from './document.model';
import { DocumentsPage } from './documents-page';
import { DocumentsStore } from './documents.store';

describe('DocumentsPage', () => {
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

  let component: DocumentsPage;

  beforeEach(async () => {
    const fakeStore = {
      documents: signal(docs),
      loading: signal(false),
      error: signal<string | null>(null),
      loadDocuments: vi.fn(() => Promise.resolve()),
      addDocument: vi.fn(async () => true),
    };

    await TestBed.configureTestingModule({
      imports: [DocumentsPage],
      providers: [{ provide: DocumentsStore, useValue: fakeStore }],
    }).compileComponents();

    component = TestBed.createComponent(DocumentsPage).componentInstance;
  });

  it('search filters by title, case-insensitive', () => {
    component.query.set('contract');
    expect(component.filteredDocuments().map((d) => d.id)).toEqual(['d-001']);
  });

  it('type filter keeps only matching type and "All" restores everything', () => {
    component.selectedType.set('Medical');
    expect(component.filteredDocuments().map((d) => d.id)).toEqual(['d-002']);
    component.selectedType.set('All');
    expect(component.filteredDocuments().map((d) => d.id)).toEqual(['d-001', 'd-002', 'd-003']);
  });

  it('search and type filter combine to an intersection', () => {
    component.query.set('report');
    component.selectedType.set('Medical');
    expect(component.filteredDocuments().map((d) => d.id)).toEqual(['d-002']);
  });
});
