import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import {
  LegalDocument,
  NewLegalDocument,
  parseDocument,
  parseDocumentList,
} from '../../features/documents/document.model';
import { API_BASE_URL } from './api.config';

@Injectable({ providedIn: 'root' })
export class DocumentApiService {
  private readonly http = inject(HttpClient);
  private readonly documentsUrl = `${inject(API_BASE_URL)}/documents`;

  getDocuments(): Observable<LegalDocument[]> {
    return this.http.get<unknown>(this.documentsUrl).pipe(map(parseDocumentList));
  }

  createDocument(doc: NewLegalDocument): Observable<LegalDocument> {
    return this.http.post<unknown>(this.documentsUrl, doc).pipe(map(parseDocument));
  }
}
