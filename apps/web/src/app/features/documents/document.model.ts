export const DOCUMENT_TYPES = ['Contract', 'Medical', 'Email', 'Financial'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const DOCUMENT_STATUSES = ['Reviewed', 'Pending'] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

/**
 * Title rules. One constant per rule, used by the validator *and* by the message that
 * explains it — the number and the sentence cannot drift apart.
 */
export const TITLE_MIN_LENGTH = 3;
export const TITLE_MAX_LENGTH = 120;

export interface LegalDocument {
  id: string;
  title: string;
  type: DocumentType;
  date: string;
  status: DocumentStatus;
}

export type NewLegalDocument = Omit<LegalDocument, 'id'>;

/** Thrown when a response does not match the contract, instead of leaking `unknown` data into the UI. */
export class ApiContractError extends Error {
  constructor(detail: string) {
    super(`Unexpected API payload: ${detail}`);
    this.name = 'ApiContractError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isDocumentType(value: unknown): value is DocumentType {
  return typeof value === 'string' && (DOCUMENT_TYPES as readonly string[]).includes(value);
}

function isDocumentStatus(value: unknown): value is DocumentStatus {
  return typeof value === 'string' && (DOCUMENT_STATUSES as readonly string[]).includes(value);
}

/**
 * Runtime check of one document. `http.get<LegalDocument[]>()` is a compile-time
 * promise about data that arrives as `unknown`; this is what actually enforces it.
 */
export function parseDocument(value: unknown): LegalDocument {
  if (!isRecord(value)) {
    throw new ApiContractError('document is not an object');
  }
  const { id, title, type, date, status } = value;
  if (
    typeof id !== 'string' ||
    typeof title !== 'string' ||
    typeof date !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date)
  ) {
    throw new ApiContractError('document has missing or mistyped fields');
  }
  if (!isDocumentType(type)) {
    throw new ApiContractError(`unknown document type "${String(type)}"`);
  }
  if (!isDocumentStatus(status)) {
    throw new ApiContractError(`unknown document status "${String(status)}"`);
  }
  return { id, title, type, date, status };
}

export function parseDocumentList(value: unknown): LegalDocument[] {
  if (!Array.isArray(value)) {
    throw new ApiContractError('document list is not an array');
  }
  return value.map(parseDocument);
}
