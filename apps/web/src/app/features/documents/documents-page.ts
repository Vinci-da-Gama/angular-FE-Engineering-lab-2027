import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DocumentStatus, DocumentType, NewLegalDocument } from './document.model';
import { DocumentsStore } from './documents.store';

@Component({
  selector: 'app-documents-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  templateUrl: './documents-page.html',
})
export class DocumentsPage {
  readonly store = inject(DocumentsStore);

  readonly query = signal('');
  readonly selectedType = signal<DocumentType | 'All'>('All');
  readonly isFormOpen = signal(false);

  readonly title = signal('');
  readonly type = signal<DocumentType>('Contract');
  readonly date = signal('');
  readonly status = signal<DocumentStatus>('Pending');

  readonly filteredDocuments = computed(() => {
    const q = this.query().trim().toLowerCase();
    const type = this.selectedType();
    return this.store.documents().filter((doc) => {
      const matchesQuery = q === '' || doc.title.toLowerCase().includes(q);
      const matchesType = type === 'All' || doc.type === type;
      return matchesQuery && matchesType;
    });
  });

  constructor() {
    void this.store.loadDocuments();
  }

  onQueryInput(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  onSelectedTypeChange(event: Event): void {
    this.selectedType.set((event.target as HTMLSelectElement).value as DocumentType | 'All');
  }

  onTitleInput(event: Event): void {
    this.title.set((event.target as HTMLInputElement).value);
  }

  onTypeChange(event: Event): void {
    this.type.set((event.target as HTMLSelectElement).value as DocumentType);
  }

  onDateInput(event: Event): void {
    this.date.set((event.target as HTMLInputElement).value);
  }

  onStatusChange(event: Event): void {
    this.status.set((event.target as HTMLSelectElement).value as DocumentStatus);
  }

  async submit(): Promise<void> {
    const doc: NewLegalDocument = {
      title: this.title().trim(),
      type: this.type(),
      date: this.date(),
      status: this.status(),
    };
    const ok = await this.store.addDocument(doc);
    if (ok) {
      this.isFormOpen.set(false);
      this.title.set('');
      this.date.set('');
    }
  }
}
