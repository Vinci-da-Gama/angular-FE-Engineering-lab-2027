import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ApiContractError,
  LegalDocument,
  NewLegalDocument,
} from '../../features/documents/document.model';
import { API_BASE_URL } from './api.config';
import { DocumentApiService } from './document-api.service';

describe('DocumentApiService', () => {
  let service: DocumentApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(DocumentApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    // Fails if a test made an HTTP request that was never asserted via expectOne().
    // Since this is a local mock API, it also catches requests left unhandled (not flushed).
    httpMock.verify();
  });

  it('getDocuments sends GET /api/documents and returns a correctly-typed array', () => {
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

    service.getDocuments().subscribe((result) => {
      expect(result).toEqual(docs);
      expect(result[0]?.type).toBe('Contract');
    });

    const req = httpMock.expectOne('/api/documents');
    expect(req.request.method).toBe('GET');
    req.flush(docs);
  });

  it('createDocument sends POST /api/documents with the correct body and returns the created document', () => {
    const payload: NewLegalDocument = {
      title: 'New Contract',
      type: 'Contract',
      date: '2026-11-22',
      status: 'Pending',
    };
    const created: LegalDocument = { id: 'd-005', ...payload };

    service.createDocument(payload).subscribe((result) => {
      expect(result).toEqual(created);
    });

    const req = httpMock.expectOne('/api/documents');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush(created, { status: 201, statusText: 'Created' });
  });

  it('getDocuments errors with HttpErrorResponse when the server returns 500', () => {
    let received: HttpErrorResponse | undefined;

    service.getDocuments().subscribe({
      error: (err: HttpErrorResponse) => {
        received = err;
      },
    });

    const req = httpMock.expectOne('/api/documents');
    req.flush('server error', {
      status: 500,
      statusText: 'Internal Server Error',
    });

    expect(received).toBeInstanceOf(HttpErrorResponse);
    expect(received?.status).toBe(500);
  });

  it('createDocument errors with HttpErrorResponse when the server returns 400', () => {
    const payload: NewLegalDocument = {
      title: 'Bad',
      type: 'Medical',
      date: '2026-11-22',
      status: 'Pending',
    };
    let received: HttpErrorResponse | undefined;

    service.createDocument(payload).subscribe({
      error: (err: HttpErrorResponse) => {
        received = err;
      },
    });

    const req = httpMock.expectOne('/api/documents');
    req.flush({ message: 'Validation failed' }, { status: 400, statusText: 'Bad Request' });

    expect(received).toBeInstanceOf(HttpErrorResponse);
    expect(received?.status).toBe(400);
  });

  it('createDocument errors with HttpErrorResponse when the server returns 500', () => {
    const payload: NewLegalDocument = {
      title: 'Server Fails',
      type: 'Contract',
      date: '2026-11-22',
      status: 'Pending',
    };
    let received: HttpErrorResponse | undefined;

    service.createDocument(payload).subscribe({
      error: (err: HttpErrorResponse) => {
        received = err;
      },
    });

    const req = httpMock.expectOne('/api/documents');
    req.flush('server error', { status: 500, statusText: 'Internal Server Error' });

    expect(received).toBeInstanceOf(HttpErrorResponse);
    expect(received?.status).toBe(500);
  });

  it('surfaces a network error to the caller', () => {
    let received: HttpErrorResponse | undefined;

    service.getDocuments().subscribe({
      error: (err: HttpErrorResponse) => {
        received = err;
      },
    });

    const req = httpMock.expectOne('/api/documents');
    req.error(new ProgressEvent('error'));

    expect(received).toBeInstanceOf(HttpErrorResponse);
    expect(received?.status).toBe(0);
  });

  it('rejects a response whose shape breaks the contract', () => {
    let received: unknown;

    service.getDocuments().subscribe({
      error: (err: unknown) => {
        received = err;
      },
    });

    const req = httpMock.expectOne('/api/documents');
    req.flush([{ id: 'd-001' }]);

    expect(received).toBeInstanceOf(ApiContractError);
  });

  it('rejects a document with an unknown type or status', () => {
    let received: unknown;

    service.getDocuments().subscribe({
      error: (err: unknown) => {
        received = err;
      },
    });

    const req = httpMock.expectOne('/api/documents');
    req.flush([
      {
        id: 'd-001',
        title: 'Weird Document',
        type: 'Invoice',
        date: '2026-11-02',
        status: 'Reviewed',
      },
    ]);

    expect(received).toBeInstanceOf(ApiContractError);
    expect((received as Error).message).toContain('Invoice');
  });

  it('builds its URLs from the injected API base URL', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'https://api.example.test/v2' },
      ],
    });
    const scoped = TestBed.inject(DocumentApiService);
    const scopedHttp = TestBed.inject(HttpTestingController);

    scoped.getDocuments().subscribe();

    const req = scopedHttp.expectOne('https://api.example.test/v2/documents');
    expect(req.request.method).toBe('GET');
    req.flush([]);
    scopedHttp.verify();
  });
});
