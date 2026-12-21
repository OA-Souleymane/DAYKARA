import { apiRequest } from './api';
export type PaySiraConfig = { configured: boolean; enabled: boolean; mode: 'test' | 'live' | null };
const endpoint = '/admin/payment-methods/paysira';
export const getPaySiraConfig = () => apiRequest<PaySiraConfig>(endpoint, { authenticated: true, cache: 'no-store' });
export const savePaySiraConfig = (apiKey: string, enabled: boolean) => apiRequest<PaySiraConfig>(endpoint, { authenticated: true, method: 'PATCH', body: JSON.stringify({ apiKey, enabled }) });
