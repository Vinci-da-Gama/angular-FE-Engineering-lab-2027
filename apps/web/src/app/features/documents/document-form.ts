import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  output,
  signal,
} from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { lastValueFrom } from 'rxjs';
import {
  DOCUMENT_STATUSES,
  DOCUMENT_TYPES,
  DocumentStatus,
  DocumentType,
  NewLegalDocument,
} from './document.model';
import { DocumentsStore } from './documents.store';

function trimmedMinLength(min: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;
    if (value === null || value === undefined || value === '') {
      return null;
    }
    const actualLength = String(value).trim().length;
    return actualLength < min ? { minlength: { requiredLength: min, actualLength } } : null;
  };
}

@Component({
  selector: 'app-document-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  templateUrl: './document-form.html',
  styleUrl: './document-form.scss',
})
export class DocumentForm {
  private readonly fb = inject(FormBuilder);
  private readonly host = inject(ElementRef<HTMLElement>);
  readonly store = inject(DocumentsStore);

  readonly closed = output<void>();
  readonly submitted = signal(false);

  readonly documentTypes = DOCUMENT_TYPES;
  readonly documentStatuses = DOCUMENT_STATUSES;

  readonly form = this.fb.group({
    title: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.maxLength(120),
      trimmedMinLength(3),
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
    // The store returns an observable (it no longer converts to a promise itself), so the
    // component awaits it here, at the single place where a boolean is actually needed.
    const ok = await lastValueFrom(this.store.addDocument(doc));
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
