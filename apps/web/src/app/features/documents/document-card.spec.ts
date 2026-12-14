import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DocumentCard } from './document-card';
import { makeDocument } from './testing/documents.fixtures';

describe('DocumentCard', () => {
  let fixture: ComponentFixture<DocumentCard>;

  function render(document = makeDocument()): HTMLElement {
    fixture = TestBed.createComponent(DocumentCard);
    fixture.componentRef.setInput('document', document);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [DocumentCard] });
  });

  it('shows the title, type and status text', () => {
    const root = render(
      makeDocument({
        title: 'Smith v Jones Contract',
        type: 'Contract',
        status: 'Reviewed',
      }),
    );

    expect(root.querySelector('h3')?.textContent?.trim()).toBe('Smith v Jones Contract');
    expect(root.textContent).toContain('Contract');
    expect(root.textContent).toContain('Reviewed');
  });

  it('renders the date in UTC regardless of the local time zone', () => {
    const root = render(makeDocument({ date: '2026-12-14' }));

    const time = root.querySelector('time') as HTMLTimeElement;
    expect(time.getAttribute('datetime')).toBe('2026-12-14');
    expect(time.textContent?.trim()).toBe('Dec 14, 2026');
  });

  it('conveys the status with text, not colour alone', () => {
    const reviewed = render(makeDocument({ status: 'Reviewed' }));
    const badge = reviewed.querySelector('.badge') as HTMLElement;
    expect(badge.textContent?.trim()).toBe('Reviewed');
    expect(badge.classList.contains('badge--reviewed')).toBe(true);

    const pendingRoot = render(makeDocument({ status: 'Pending' }));
    const pending = pendingRoot.querySelector('.badge') as HTMLElement;
    expect(pending.textContent?.trim()).toBe('Pending');
    expect(pending.classList.contains('badge--pending')).toBe(true);
  });
});
