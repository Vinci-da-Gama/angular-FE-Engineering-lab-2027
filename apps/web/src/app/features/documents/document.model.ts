export type DocumentType = 'Contract' | 'Medical' | 'Email' | 'Financial';

export type DocumentStatus = 'Reviewed' | 'Pending';

export interface LegalDocument {
  id: string;
  title: string;
  type: DocumentType;
  date: string;
  status: DocumentStatus;
}

export type NewLegalDocument = Omit<LegalDocument, 'id'>;
