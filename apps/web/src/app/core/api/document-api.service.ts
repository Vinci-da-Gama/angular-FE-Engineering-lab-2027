import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { LegalDocument, NewLegalDocument } from '../../features/documents/document.model';

const API_BASE = '/api/documents';

@Injectable({ providedIn: 'root' })
export class DocumentApiService {
  private readonly http = inject(HttpClient);

  getDocuments(): Observable<LegalDocument[]> {
    return this.http.get<LegalDocument[]>(API_BASE);
  }

  createDocument(doc: NewLegalDocument): Observable<LegalDocument> {
    return this.http.post<LegalDocument>(API_BASE, doc);
  }
}
