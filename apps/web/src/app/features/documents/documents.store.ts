import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom } from 'rxjs';
import { DocumentApiService } from '../../core/api/document-api.service';
import { LegalDocument, NewLegalDocument } from './document.model';

interface DocumentsState {
  documents: LegalDocument[];
  loading: boolean;
  error: string | null;
}

const initialState: DocumentsState = {
  documents: [],
  loading: false,
  error: null,
};

export const DocumentsStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed(({ documents }) => ({
    documentCount: computed(() => documents().length),
  })),
  withMethods((store, api = inject(DocumentApiService)) => ({
    async loadDocuments(): Promise<void> {
      patchState(store, { loading: true, error: null });
      try {
        const documents = await firstValueFrom(api.getDocuments());
        patchState(store, { documents, loading: false });
      } catch {
        patchState(store, { loading: false, error: 'Failed to load documents.' });
      }
    },
    async addDocument(doc: NewLegalDocument): Promise<boolean> {
      patchState(store, { loading: true, error: null });
      try {
        const created = await firstValueFrom(api.createDocument(doc));
        patchState(store, {
          documents: [...store.documents(), created],
          loading: false,
        });
        return true;
      } catch {
        patchState(store, { loading: false, error: 'Failed to add document.' });
        return false;
      }
    },
  })),
);
