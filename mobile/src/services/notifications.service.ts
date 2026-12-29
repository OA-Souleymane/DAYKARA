import { API_URL } from '../config/api.config';
import { getToken } from './auth.storage';

export type Notification = { id: string; type: string; title: string; message: string; readAt: string | null; createdAt: string; data?: { kind?: string; missionId?: string; contactRequestId?: string; providerId?: string } | null };
export type NotificationList = { notifications: Notification[]; unreadCount: number };
async function request<T>(path: string, method = 'GET', signal?: AbortSignal): Promise<T> {
  const token = await getToken();
  if (!token) throw new Error('Connexion requise.');
  const response = await fetch(`${API_URL}/notifications${path}`, { method, signal, headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error('Impossible de charger les notifications.');
  return response.json() as Promise<T>;
}
export const getNotifications = (signal?: AbortSignal) => request<NotificationList>('', 'GET', signal);
export const readNotification = (id: string) => request<{ id: string; readAt: string }>(`/${encodeURIComponent(id)}/read`, 'PATCH');
export const readAllNotifications = () => request<{ count: number }>('/read-all', 'PATCH');
