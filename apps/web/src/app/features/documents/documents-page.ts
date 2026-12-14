import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { DocumentCard } from './document-card';
import { DocumentForm } from './document-form';
import { DOCUMENT_TYPES, DocumentType } from './document.model';
import { DocumentsStore } from './documents.store';

@Component({
  selector: 'app-documents-page',
  imports: [DocumentCard, DocumentForm],
  templateUrl: './documents-page.html',
  styleUrl: './documents-page.scss',
})
export class DocumentsPage {
  readonly store = inject(DocumentsStore);

  readonly query = signal('');
  readonly selectedType = signal<DocumentType | 'All'>('All');
  readonly isFormOpen = signal(false);

  readonly documentTypes = DOCUMENT_TYPES;
  readonly skeletonCards = [0, 1, 2];

  private readonly addButton = viewChild<ElementRef<HTMLButtonElement>>('addButton');

  /** Single source of truth for the count: the store's computed, not a second copy here. */
  readonly totalCount = this.store.documentCount;

  readonly filteredDocuments = computed(() => {
    const q = this.query().trim().toLowerCase();
    const type = this.selectedType();
    return this.store.documents().filter((doc) => {
      const matchesQuery = q === '' || doc.title.toLowerCase().includes(q);
      const matchesType = type === 'All' || doc.type === type;
      return matchesQuery && matchesType;
    });
  });

  /**
   * Skeleton screen only when the *list* is loading and nothing is on screen yet. A save
   * never sets `loadingList`, so adding a document cannot swap the list for skeletons.
   */
  readonly isLoadingEmpty = computed(() => this.store.loadingList() && this.totalCount() === 0);

  /**
   * The page banner reports list failures only — save failures belong to the form, which is
   * still visible when it happens. No suppression rule is needed any more.
   */
  readonly showPageError = computed(
    () => this.store.listError() !== null && !this.store.loadingList(),
  );

  readonly isEmpty = computed(
    () => !this.store.loadingList() && this.totalCount() === 0 && !this.showPageError(),
  );

  readonly hasNoMatches = computed(
    () => this.totalCount() > 0 && this.filteredDocuments().length === 0,
  );

  constructor() {
    void this.store.loadDocuments();
  }

  toggleForm(): void {
    this.isFormOpen.update((open) => !open);
  }

  /** Closing the form must return focus to its trigger, or keyboard users lose their place. */
  closeForm(): void {
    this.isFormOpen.set(false);
    this.addButton()?.nativeElement.focus();
  }

  retry(): void {
    void this.store.loadDocuments();
  }

  clearFilters(): void {
    this.query.set('');
    this.selectedType.set('All');
  }

  onQueryInput(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  onSelectedTypeChange(event: Event): void {
    this.selectedType.set((event.target as HTMLSelectElement).value as DocumentType | 'All');
  }
}
