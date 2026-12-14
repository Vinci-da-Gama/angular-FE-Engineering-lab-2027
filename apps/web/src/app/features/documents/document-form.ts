import { Component, ElementRef, inject, output, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import {
  DOCUMENT_STATUSES,
  DOCUMENT_TYPES,
  DocumentStatus,
  DocumentType,
  NewLegalDocument,
  TITLE_MAX_LENGTH,
  TITLE_MIN_LENGTH,
} from './document.model';
import { DocumentsStore } from './documents.store';

function trimmedMinLength(min: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    // AbstractControl.value is typed `any`; treat it as unknown instead of trusting it.
    const value: unknown = control.value;
    if (typeof value !== 'string') {
      // `required` owns the empty case; anything that is not text has no length to check.
      return null;
    }
    const actualLength = value.trim().length;
    return actualLength < min ? { minlength: { requiredLength: min, actualLength } } : null;
  };
}

@Component({
  selector: 'app-document-form',
  imports: [ReactiveFormsModule],
  templateUrl: './document-form.html',
  styleUrl: './document-form.scss',
})
export class DocumentForm {
  private readonly fb = inject(FormBuilder);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly store = inject(DocumentsStore);

  readonly closed = output<void>();
  readonly submitted = signal(false);

  readonly documentTypes = DOCUMENT_TYPES;
  readonly documentStatuses = DOCUMENT_STATUSES;
  readonly titleMinLength = TITLE_MIN_LENGTH;
  readonly titleMaxLength = TITLE_MAX_LENGTH;

  readonly form = this.fb.group({
    title: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.maxLength(TITLE_MAX_LENGTH),
      trimmedMinLength(TITLE_MIN_LENGTH),
    ]),
    type: this.fb.control<DocumentType | null>(null, Validators.required),
    date: this.fb.nonNullable.control('', Validators.required),
    status: this.fb.control<DocumentStatus | null>(null, Validators.required),
  });

  showError(controlName: 'title' | 'type' | 'date' | 'status'): boolean {
    const control = this.form.controls[controlName];
    return control.invalid && (control.touched || this.submitted());
  }

  async onSubmit(): Promise<void> {
    if (this.store.loading()) {
      return;
    }
    this.submitted.set(true);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.focusFirstInvalid();
      return;
    }
    const raw = this.form.getRawValue();
    if (raw.type === null || raw.status === null) {
      return;
    }
    const doc: NewLegalDocument = {
      title: raw.title.trim(),
      type: raw.type,
      date: raw.date,
      status: raw.status,
    };
    const ok = await this.store.addDocument(doc);
    if (ok) {
      this.reset();
      this.closed.emit();
    }
  }

  reset(): void {
    this.form.reset();
    this.submitted.set(false);
  }

  private focusFirstInvalid(): void {
    const names: (keyof typeof this.form.controls)[] = ['title', 'type', 'date', 'status'];
    const firstInvalid = names.find((name) => this.form.controls[name].invalid);
    if (!firstInvalid) {
      return;
    }
    const el = this.host.nativeElement.querySelector(`[formControlName="${firstInvalid}"]`);
    if (el instanceof HTMLElement) {
      el.focus();
    }
  }
}
