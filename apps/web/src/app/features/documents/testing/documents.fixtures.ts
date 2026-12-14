import { LegalDocument } from '../document.model';

/** Fixed dates only: never `new Date()`, so tests stay deterministic. */
export const DOCUMENTS: LegalDocument[] = [
  {
    id: 'd-001',
    title: 'Smith v Jones Contract',
    type: 'Contract',
    date: '2026-11-02',
    status: 'Reviewed',
  },
  {
    id: 'd-002',
    title: 'Medical Report',
    type: 'Medical',
    date: '2026-11-09',
    status: 'Pending',
  },
  {
    id: 'd-003',
    title: 'Email Correspondence',
    type: 'Email',
    date: '2026-11-15',
    status: 'Reviewed',
  },
];

/** Returns a fresh object each call so tests never share mutable state. */
export function makeDocument(overrides: Partial<LegalDocument> = {}): LegalDocument {
  return {
    id: 'd-100',
    title: 'Test Document',
    type: 'Contract',
    date: '2026-12-14',
    status: 'Pending',
    ...overrides,
  };
}
