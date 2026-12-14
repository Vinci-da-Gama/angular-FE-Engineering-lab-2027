import { HttpErrorResponse } from '@angular/common/http';
import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom } from 'rxjs';
import { DocumentApiService } from '../../core/api/document-api.service';
import { LegalDocument, NewLegalDocument } from './document.model';

interface DocumentsState {
  documents: LegalDocument[];
  /** A list load is in flight. Never true because of a save. */
  loadingList: boolean;
  /** Why the last list load failed, if it did. */
  listError: string | null;
  /** A create is in flight. Never true because of a list load. */
  saving: boolean;
  /** Why the last create failed, if it did. */
  saveError: string | null;
}

const initialState: DocumentsState = {
  documents: [],
  loadingList: false,
  listError: null,
  saving: false,
  saveError: null,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * The mock API answers a rejected create with `{ message, errors: string[] }`.
 * Those field messages are the only useful thing in a 400, so surface them
 * instead of a blanket "failed".
 */
function validationMessages(error: unknown): string[] {
  if (!(error instanceof HttpErrorResponse) || !isRecord(error.error)) {
    return [];
  }
  const errors = error.error['errors'];
  if (!Array.isArray(errors)) {
    return [];
  }
  return errors.filter((entry): entry is string => typeof entry === 'string');
}

function describeFailure(error: unknown, fallback: string): string {
  const details = validationMessages(error);
  if (details.length > 0) {
    return `${fallback} ${details.join(' ')}`;
  }
  if (error instanceof HttpErrorResponse && error.status === 0) {
    return `${fallback} The server could not be reached.`;
  }
  return fallback;
}

export const DocumentsStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed(({ documents }) => ({
    documentCount: computed(() => documents().length),
  })),
  withMethods((store, api = inject(DocumentApiService)) => {
    // Monotonic counter: only the newest load may write state. Without it, a Retry
    // pressed while a request is in flight lets the slower, older response win.
    let loadSequence = 0;

    return {
      async loadDocuments(): Promise<void> {
        const sequence = ++loadSequence;
        patchState(store, { loadingList: true, listError: null });
        try {
          const documents = await firstValueFrom(api.getDocuments());
          if (sequence !== loadSequence) {
            return;
          }
          patchState(store, { documents, loadingList: false });
        } catch (error) {
          if (sequence !== loadSequence) {
            return;
          }
          patchState(store, {
            loadingList: false,
            listError: describeFailure(error, 'Failed to load documents.'),
          });
        }
      },

      async addDocument(doc: NewLegalDocument): Promise<boolean> {
        patchState(store, { saving: true, saveError: null });
        try {
          const created = await firstValueFrom(api.createDocument(doc));
          patchState(store, {
            documents: [...store.documents(), created],
            saving: false,
          });
          return true;
        } catch (error) {
          patchState(store, {
            saving: false,
            saveError: describeFailure(error, 'Failed to add document.'),
          });
          return false;
        }
      },
    };
  }),
);
