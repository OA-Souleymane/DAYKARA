import { API_URL } from '../config/api.config';
import { getToken } from './auth.storage';
export const LEGAL_TYPES = ['TERMS_OF_USE', 'SAFETY_CHARTER', 'PRIVACY_POLICY'] as const;
export type LegalType = typeof LEGAL_TYPES[number];
export type LegalRole = 'CLIENT' | 'PROVIDER';
export function getRequiredLegalTypes(role: LegalRole): LegalType[] {
  return LEGAL_TYPES.filter(type => role === 'PROVIDER' || type !== 'SAFETY_CHARTER');
}
export type LegalDocument = { id: string; type: LegalType; title: string; version: string; content: string; publishedAt: string; effectiveAt: string };
export const LEGAL_LABELS: Record<LegalType, string> = { TERMS_OF_USE: "Conditions générales d’utilisation", SAFETY_CHARTER: 'Charte de sécurité', PRIVACY_POLICY: 'Politique de confidentialité' };
async function request<T>(path: string, authenticated = false, ids?: string[]): Promise<T> {
  const token = authenticated ? await getToken() : null;
  if (authenticated && !token) throw new Error('Vous devez vous connecter.');
  const response = await fetch(`${API_URL}/legal-documents${path}`, { method: ids ? 'POST' : 'GET', headers: { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(ids ? { 'Content-Type': 'application/json' } : {}) }, ...(ids ? { body: JSON.stringify({ documentIds: ids }) } : {}) });
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) throw new Error(Array.isArray(data?.message) ? data.message.join('\n') : data?.message || `Erreur serveur (${response.status})`);
  return data as T;
}
export const getLegalDocuments = () => request<LegalDocument[]>('');
export const getLegalDocument = (type: LegalType) => request<LegalDocument>(`/current/${type}`);
export const getPendingLegalDocuments = () => request<{ready: boolean; documents: LegalDocument[]}>('/pending', true);
export const acceptLegalDocuments = (ids: string[]) => request<{message: string}>('/accept', true, ids);
