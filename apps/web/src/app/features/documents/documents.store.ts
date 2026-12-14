import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { EMPTY, Observable, catchError, map, of, pipe, switchMap, tap } from 'rxjs';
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
    /**
     * Reactive method: every call is pushed through `switchMap`, so a superseded load is
     * cancelled and only the newest response reaches the state. This is the behaviour
     * `async/await + firstValueFrom` could not provide.
     */
    loadDocuments: rxMethod<void>(
      pipe(
        tap(() => patchState(store, { loading: true, error: null })),
        switchMap(() =>
          api.getDocuments().pipe(
            tap({
              next: (documents) => patchState(store, { documents, loading: false }),
              error: () =>
                patchState(store, { loading: false, error: 'Failed to load documents.' }),
            }),
            catchError(() => EMPTY),
          ),
        ),
      ),
    ),

    /**
     * Returns the outcome instead of being a reactive method: `switchMap` would cancel an
     * in-flight save, and the caller needs to know whether it succeeded before closing the
     * form. Still no `firstValueFrom` inside the store — the observable is returned as-is.
     */
    addDocument(doc: NewLegalDocument): Observable<boolean> {
      patchState(store, { loading: true, error: null });

      return api.createDocument(doc).pipe(
        tap({
          next: (created) =>
            patchState(store, {
              documents: [...store.documents(), created],
              loading: false,
            }),
          error: () => patchState(store, { loading: false, error: 'Failed to add document.' }),
        }),
        map(() => true),
        catchError(() => of(false)),
      );
    },
  })),
);
