import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { DocumentApiService } from '../../core/api/document-api.service';
import { LegalDocument } from './document.model';
import { DocumentsStore } from './documents.store';

describe('DocumentsStore', () => {
  let getDocuments: ReturnType<typeof vi.fn>;
  let createDocument: ReturnType<typeof vi.fn>;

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
  ];

  beforeEach(() => {
    getDocuments = vi.fn();
    createDocument = vi.fn();
    TestBed.configureTestingModule({
      providers: [{ provide: DocumentApiService, useValue: { getDocuments, createDocument } }],
    });
  });

  it('initial state: no documents, nothing loading, no errors, documentCount 0', () => {
    const store = TestBed.inject(DocumentsStore);
    expect(store.documents()).toEqual([]);
    expect(store.loadingList()).toBe(false);
    expect(store.listError()).toBeNull();
    expect(store.saving()).toBe(false);
    expect(store.saveError()).toBeNull();
    expect(store.documentCount()).toBe(0);
  });

  it('load success: documents populated, loading false, error null, API called once', async () => {
    getDocuments.mockReturnValue(of(docs));
    const store = TestBed.inject(DocumentsStore);
    await store.loadDocuments();
    expect(store.documents()).toEqual(docs);
    expect(store.loadingList()).toBe(false);
    expect(store.listError()).toBeNull();
    expect(getDocuments).toHaveBeenCalledTimes(1);
  });

  it('load failure: error set, loading false, documents unchanged', async () => {
    getDocuments.mockReturnValue(throwError(() => new Error('boom')));
    const store = TestBed.inject(DocumentsStore);
    await store.loadDocuments();
    expect(store.listError()).toBe('Failed to load documents.');
    expect(store.loadingList()).toBe(false);
    expect(store.documents()).toEqual([]);
  });

  it('add success: returns true, document appended, loading false', async () => {
    const created: LegalDocument = {
      id: 'd-003',
      title: 'New Contract',
      type: 'Contract',
      date: '2026-11-22',
      status: 'Pending',
    };
    createDocument.mockReturnValue(of(created));
    const store = TestBed.inject(DocumentsStore);
    const result = await store.addDocument({
      title: 'New Contract',
      type: 'Contract',
      date: '2026-11-22',
      status: 'Pending',
    });
    expect(result).toBe(true);
    expect(store.documents()).toEqual([created]);
    expect(store.saving()).toBe(false);
  });

  it('add failure: returns false, error set, documents unchanged', async () => {
    createDocument.mockReturnValue(throwError(() => new Error('boom')));
    const store = TestBed.inject(DocumentsStore);
    const result = await store.addDocument({
      title: 'Bad',
      type: 'Medical',
      date: '2026-11-22',
      status: 'Pending',
    });
    expect(result).toBe(false);
    expect(store.saveError()).toBe('Failed to add document.');
    expect(store.documents()).toEqual([]);
  });

  it('sets loading while the request is in flight and clears it afterwards', async () => {
    const subject = new Subject<LegalDocument[]>();
    getDocuments.mockReturnValue(subject.asObservable());
    const store = TestBed.inject(DocumentsStore);

    const pending = store.loadDocuments();
    expect(store.loadingList()).toBe(true);

    subject.next(docs);
    subject.complete();
    await pending;

    expect(store.loadingList()).toBe(false);
    expect(store.documents()).toEqual(docs);
  });

  it('clears the error on a later successful load', async () => {
    getDocuments.mockReturnValue(throwError(() => new Error('boom')));
    const store = TestBed.inject(DocumentsStore);
    await store.loadDocuments();
    expect(store.listError()).toBe('Failed to load documents.');

    getDocuments.mockReturnValue(of(docs));
    await store.loadDocuments();

    expect(store.listError()).toBeNull();
    expect(store.documents()).toEqual(docs);
  });

  it('recomputes documentCount when documents change', async () => {
    const store = TestBed.inject(DocumentsStore);
    expect(store.documentCount()).toBe(0);

    getDocuments.mockReturnValue(of(docs));
    await store.loadDocuments();
    expect(store.documentCount()).toBe(2);

    createDocument.mockReturnValue(
      of({ id: 'd-003', title: 'Third', type: 'Email', date: '2026-11-15', status: 'Pending' }),
    );
    await store.addDocument({
      title: 'Third',
      type: 'Email',
      date: '2026-11-15',
      status: 'Pending',
    });
    expect(store.documentCount()).toBe(3);
  });

  it('ignores a stale load response so a slow first request cannot overwrite a newer one', async () => {
    const first = new Subject<LegalDocument[]>();
    const second = new Subject<LegalDocument[]>();
    getDocuments
      .mockReturnValueOnce(first.asObservable())
      .mockReturnValueOnce(second.asObservable());
    const store = TestBed.inject(DocumentsStore);

    const firstLoad = store.loadDocuments();
    const secondLoad = store.loadDocuments();

    second.next([
      { id: 'd-009', title: 'Fresh', type: 'Email', date: '2026-11-15', status: 'Pending' },
    ]);
    second.complete();
    await secondLoad;

    // The older request answers last and must not win.
    first.next(docs);
    first.complete();
    await firstLoad;

    expect(store.documents().map((doc) => doc.id)).toEqual(['d-009']);
    expect(store.loadingList()).toBe(false);
  });

  it('surfaces the server validation messages from a 400 instead of a blanket failure', async () => {
    const rejection = new HttpErrorResponse({
      status: 400,
      statusText: 'Bad Request',
      error: { message: 'Validation failed', errors: ['title must be a non-empty string'] },
    });
    createDocument.mockReturnValue(throwError(() => rejection));
    const store = TestBed.inject(DocumentsStore);

    const result = await store.addDocument({
      title: ' ',
      type: 'Medical',
      date: '2026-11-22',
      status: 'Pending',
    });

    expect(result).toBe(false);
    expect(store.saveError()).toBe('Failed to add document. title must be a non-empty string');
  });

  it('keeps the list half and the save half independent', async () => {
    const store = TestBed.inject(DocumentsStore);

    // A failing save must not look like a failed list load...
    createDocument.mockReturnValue(throwError(() => new Error('boom')));
    await store.addDocument({
      title: 'Anything',
      type: 'Contract',
      date: '2026-11-22',
      status: 'Pending',
    });
    expect(store.saveError()).toBe('Failed to add document.');
    expect(store.listError()).toBeNull();
    expect(store.loadingList()).toBe(false);

    // ...and a failing load must not look like a failed save.
    getDocuments.mockReturnValue(throwError(() => new Error('boom')));
    await store.loadDocuments();
    expect(store.listError()).toBe('Failed to load documents.');
    expect(store.saveError()).toBe('Failed to add document.');
  });

  it('reports the in-flight flag for the operation that is actually running', async () => {
    const documentsRequest = new Subject<LegalDocument[]>();
    getDocuments.mockReturnValue(documentsRequest.asObservable());
    const store = TestBed.inject(DocumentsStore);

    const pendingLoad = store.loadDocuments();
    expect(store.loadingList()).toBe(true);
    expect(store.saving()).toBe(false);

    documentsRequest.next(docs);
    documentsRequest.complete();
    await pendingLoad;
    expect(store.loadingList()).toBe(false);

    const createRequest = new Subject<LegalDocument>();
    createDocument.mockReturnValue(createRequest.asObservable());
    const pendingSave = store.addDocument({
      title: 'Anything',
      type: 'Contract',
      date: '2026-11-22',
      status: 'Pending',
    });
    expect(store.saving()).toBe(true);
    expect(store.loadingList()).toBe(false);

    createRequest.next({
      id: 'd-004',
      title: 'Anything',
      type: 'Contract',
      date: '2026-11-22',
      status: 'Pending',
    });
    createRequest.complete();
    await pendingSave;
    expect(store.saving()).toBe(false);
  });

  it('explains an unreachable server when the request never gets a status', async () => {
    getDocuments.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' })),
    );
    const store = TestBed.inject(DocumentsStore);

    await store.loadDocuments();

    expect(store.listError()).toBe('Failed to load documents. The server could not be reached.');
  });
});
