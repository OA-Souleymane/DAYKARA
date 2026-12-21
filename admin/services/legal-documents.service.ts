import { clearAdminSession, hasValidAdminSession } from './auth.service';

import { API_URL } from "./api.config";
export type LegalDocumentType = 'TERMS_OF_USE' | 'SAFETY_CHARTER' | 'PRIVACY_POLICY';
export type LegalDocumentStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type LegalPublication = { type: LegalDocumentType; documentId: string; effectiveAt: string; publishedById: string | null };
export type LegalDocument = {
  id: string; type: LegalDocumentType; title: string; version: string; content: string;
  status: LegalDocumentStatus; createdAt: string; updatedAt: string; publishedAt: string | null;
  publication?: LegalPublication | null;
  _count?: { acceptances: number; guestAcceptances: number };
};
export type CreateLegalDocumentInput = Pick<LegalDocument, 'type' | 'title' | 'version' | 'content'>;
export type UpdateLegalDocumentInput = Partial<Pick<LegalDocument, 'title' | 'content'>>;
export type LegalAcceptancesResponse = {
  document: Pick<LegalDocument, 'id' | 'type' | 'version'> & { _count: { acceptances: number; guestAcceptances: number } };
  users: { acceptedAt: string; user: { id: string; fullName: string } }[];
  limit: number;
};
export const LEGAL_DOCUMENT_LABELS: Record<LegalDocumentType, string> = {
  TERMS_OF_USE: "Conditions générales d'utilisation",
  SAFETY_CHARTER: 'Charte de sécurité',
  PRIVACY_POLICY: 'Politique de confidentialité',
};
async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (!hasValidAdminSession()) throw new Error('Session expirée. Veuillez vous reconnecter.');
  const token = localStorage.getItem('access_token');
  if (!token) throw new Error('Session administrateur introuvable.');
  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${token}`);
  headers.set('Accept', 'application/json');
  if (options.body) headers.set('Content-Type', 'application/json');
  const response = await fetch(`${API_URL}/admin/legal-documents${path}`, { ...options, headers, cache: 'no-store' });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) { clearAdminSession(); throw new Error('Session expirée. Veuillez vous reconnecter.'); }
    const message = Array.isArray(body?.message) ? body.message.join(' ') : body?.message;
    throw new Error(typeof message === 'string' && message ? message : `Erreur API (${response.status}).`);
  }
  if (body === null) throw new Error('Réponse API invalide.');
  return body as T;
}
export function getLegalDocuments(signal?: AbortSignal) {
  return request<LegalDocument[]>('', { signal });
}
export function createLegalDocument(data: CreateLegalDocumentInput) {
  return request<LegalDocument>('', { method: 'POST', body: JSON.stringify(data) });
}
export function updateLegalDocument(id: string, data: UpdateLegalDocumentInput) {
  return request<LegalDocument>(`/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(data) });
}
export function publishLegalDocument(id: string) {
  return request<LegalPublication & { document: LegalDocument }>(`/${encodeURIComponent(id)}/publish`, { method: 'PATCH' });
}
export function getLegalDocumentAcceptances(id: string, signal?: AbortSignal) {
  return request<LegalAcceptancesResponse>(`/${encodeURIComponent(id)}/acceptances`, { signal });
}
