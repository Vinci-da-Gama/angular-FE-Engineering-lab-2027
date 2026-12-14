export const DOCUMENT_TYPES = ['Contract', 'Medical', 'Email', 'Financial'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const DOCUMENT_STATUSES = ['Reviewed', 'Pending'] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

export interface LegalDocument {
  id: string;
  title: string;
  type: DocumentType;
  date: string;
  status: DocumentStatus;
}

export type NewLegalDocument = Omit<LegalDocument, 'id'>;
