import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DocumentForm } from './document-form';
import { DocumentsStore } from './documents.store';

describe('DocumentForm', () => {
  let component: DocumentForm;
  let fixture: ComponentFixture<DocumentForm>;
  let addDocument: ReturnType<typeof vi.fn>;
  let saving: ReturnType<typeof signal<boolean>>;
  let saveError: ReturnType<typeof signal<string | null>>;

  beforeEach(async () => {
    addDocument = vi.fn().mockResolvedValue(true);
    saving = signal(false);
    saveError = signal<string | null>(null);

    await TestBed.configureTestingModule({
      imports: [DocumentForm],
      providers: [{ provide: DocumentsStore, useValue: { addDocument, saving, saveError } }],
    }).compileComponents();

    fixture = TestBed.createComponent(DocumentForm);
    component = fixture.componentInstance;
  });

  it('empty form is invalid', () => {
    expect(component.form.invalid).toBe(true);
  });

  it('rejects an empty title with required', () => {
    component.form.controls.title.setValue('');
    expect(component.form.controls.title.hasError('required')).toBe(true);
  });

  it('rejects a title shorter than 3 characters with minlength', () => {
    component.form.controls.title.setValue('ab');
    expect(component.form.controls.title.hasError('minlength')).toBe(true);
  });

  it('rejects a whitespace-only title', () => {
    component.form.controls.title.setValue('   ');
    expect(component.form.controls.title.hasError('minlength')).toBe(true);
  });

  it('rejects a title longer than 120 characters with maxlength', () => {
    component.form.controls.title.setValue('a'.repeat(121));
    expect(component.form.controls.title.hasError('maxlength')).toBe(true);
  });

  it('requires type, date and status', () => {
    expect(component.form.controls.type.hasError('required')).toBe(true);
    expect(component.form.controls.date.hasError('required')).toBe(true);
    expect(component.form.controls.status.hasError('required')).toBe(true);
  });

  it('is valid when all fields are filled', () => {
    component.form.setValue({
      title: 'Medical Report',
      type: 'Medical',
      date: '2026-11-09',
      status: 'Pending',
    });
    expect(component.form.valid).toBe(true);
  });

  it('submits a valid form once with a trimmed title', async () => {
    component.form.setValue({
      title: '  New Contract  ',
      type: 'Contract',
      date: '2026-12-14',
      status: 'Pending',
    });
    await component.onSubmit();
    expect(addDocument).toHaveBeenCalledTimes(1);
    expect(addDocument).toHaveBeenCalledWith({
      title: 'New Contract',
      type: 'Contract',
      date: '2026-12-14',
      status: 'Pending',
    });
  });

  it('does not call addDocument when the form is invalid', async () => {
    await component.onSubmit();
    expect(addDocument).not.toHaveBeenCalled();
    expect(component.submitted()).toBe(true);
    expect(component.form.controls.title.touched).toBe(true);
  });

  it('resets the form and emits closed on success', async () => {
    const closed = vi.fn();
    component.closed.subscribe(closed);
    component.form.setValue({
      title: 'Valid Title',
      type: 'Contract',
      date: '2026-12-14',
      status: 'Pending',
    });
    await component.onSubmit();
    expect(component.form.controls.title.value).toBe('');
    expect(component.form.controls.type.value).toBeNull();
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it('keeps values and does not emit closed on failure', async () => {
    addDocument.mockResolvedValue(false);
    saveError.set('Failed to add document.');
    const closed = vi.fn();
    component.closed.subscribe(closed);
    component.form.setValue({
      title: 'Valid Title',
      type: 'Contract',
      date: '2026-12-14',
      status: 'Pending',
    });
    await component.onSubmit();
    expect(component.form.controls.title.value).toBe('Valid Title');
    expect(closed).not.toHaveBeenCalled();
  });

  it('reset clears values and the submitted flag', () => {
    component.form.setValue({
      title: 'Something',
      type: 'Contract',
      date: '2026-12-14',
      status: 'Pending',
    });
    component.submitted.set(true);
    component.reset();
    expect(component.form.controls.title.value).toBe('');
    expect(component.form.controls.type.value).toBeNull();
    expect(component.submitted()).toBe(false);
  });

  it('does not call addDocument while a save is already in flight', async () => {
    saving.set(true);
    component.form.setValue({
      title: 'Valid Title',
      type: 'Contract',
      date: '2026-12-14',
      status: 'Pending',
    });
    await component.onSubmit();
    expect(addDocument).not.toHaveBeenCalled();
  });

  it('associates every control with its visible label', () => {
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const expectations: [string, string][] = [
      ['document-title', 'Document title'],
      ['document-type', 'Document type'],
      ['document-date', 'Document date'],
      ['document-status', 'Status'],
    ];
    for (const [id, labelText] of expectations) {
      const label = root.querySelector(`label[for="${id}"]`);
      expect(label?.textContent?.trim()).toBe(labelText);
      expect(root.querySelector(`#${id}`)).toBeTruthy();
    }
  });

  it('marks invalid controls with aria-invalid and links the error text', async () => {
    fixture.detectChanges();
    await component.onSubmit();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    const title = root.querySelector('#document-title') as HTMLInputElement;
    expect(title.getAttribute('aria-invalid')).toBe('true');
    const describedBy = title.getAttribute('aria-describedby');
    expect(describedBy).toBe('document-title-error');
    expect(root.querySelector(`#${describedBy}`)?.textContent?.trim()).toBe('Title is required.');

    const type = root.querySelector('#document-type') as HTMLSelectElement;
    expect(type.getAttribute('aria-invalid')).toBe('true');
    expect(root.querySelector('#document-type-error')?.textContent?.trim()).toBe(
      'Select a document type.',
    );
  });

  it('announces the store error in a role="alert" region', () => {
    saveError.set('Failed to add document.');
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('Failed to add document.');
  });
});
