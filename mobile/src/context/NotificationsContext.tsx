import { createContext, useContext, useEffect, useState, useCallback, useRef, type ReactNode } from 'react';
import { useAndroidPush } from "../services/useAndroidPush";
import { AppState } from 'react-native';
import { useAuth } from './AuthContext';
import { getNotifications, readNotification, readAllNotifications, type NotificationList } from '../services/notifications.service';
import { getGuestMissionNotices, markGuestMissionSeen } from '../services/guest-mission-tracking';
import { getMyProviderProfile } from '../services/provider.service';
const empty: NotificationList = { notifications: [], unreadCount: 0 };
function useNotificationState() {
  const { user, loading: authLoading } = useAuth();
  const id = authLoading ? undefined : user?.id;
  const role = user?.role;
  const [snapshot, setSnapshot] = useState<{ id?: string; list: NotificationList; hidden: boolean; reason: string }>({ list: empty, hidden: false, reason: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const generation = useRef(0);
  const active = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    if (!id) return;
    const seq = ++generation.current;
    active.current?.abort();
    const controller = new AbortController(); active.current = controller;
    setLoading(true); setError('');
    const [list, profile] = await Promise.allSettled([getNotifications(controller.signal), role === 'PROVIDER' ? getMyProviderProfile() : Promise.resolve(null)]);
    if (seq !== generation.current || controller.signal.aborted) return;
    setSnapshot(old => ({ id, list: list.status === 'fulfilled' ? list.value : old.id === id ? old.list : empty, hidden: profile.status === 'fulfilled' ? profile.value?.isHidden === true : old.id === id && old.hidden, reason: profile.status === 'fulfilled' ? profile.value?.hiddenReason ?? '' : old.id === id ? old.reason : '' }));
    if (list.status === 'rejected') setError('Notifications indisponibles. Réessayez.');
    setLoading(false);
  }, [id, role]);
  const androidPush = useAndroidPush(authLoading, id && (role === "CLIENT" || role === "PROVIDER") ? id : null, refresh);
  useEffect(() => {
    setSnapshot({ id, list: empty, hidden: false, reason: '' }); setError(''); setLoading(false);
    if (!id) return;
    void refresh();
    const timer = setInterval(() => { if (AppState.currentState === 'active') void refresh(); }, 15000);
    const sub = AppState.addEventListener('change', state => { if (state === 'active') void refresh(); });
    return () => { ++generation.current; active.current?.abort(); clearInterval(timer); sub.remove(); };
  }, [id, refresh]);
  const mark = async (notificationId?: string) => {
    if (!id) return;
    try { if (notificationId) await readNotification(notificationId); else await readAllNotifications(); await refresh(); }
    catch { setError('Impossible de marquer la notification comme lue.'); }
  };
  const guest = !authLoading && !user;
  const [guestSnapshot, setGuestSnapshot] = useState<Awaited<ReturnType<typeof getGuestMissionNotices>>>({ rows: [], total: 0, notices: [], unread: 0, error: "" });
  const guestSeq = useRef(0);
  const guestAbort = useRef<AbortController | null>(null);
  const refreshGuest = useCallback(async () => {
    if (!guest) return;
    guestAbort.current?.abort();
    const controller = new AbortController(); guestAbort.current = controller;
    const seq = ++guestSeq.current;
    try {
      const result = await getGuestMissionNotices(controller.signal);
      if (seq === guestSeq.current && !controller.signal.aborted) setGuestSnapshot(result);
    } catch {
      if (seq === guestSeq.current && !controller.signal.aborted) setGuestSnapshot(old => ({ ...old, error: "Suivi invité indisponible. Réessayez." }));
    }
  }, [guest]);
  useEffect(() => {
    setGuestSnapshot({ rows: [], total: 0, notices: [], unread: 0, error: "" });
    if (!guest) return;
    void refreshGuest();
    const timer = setInterval(() => { if (AppState.currentState === "active") void refreshGuest(); }, 15000);
    const sub = AppState.addEventListener("change", state => { if (state === "active") void refreshGuest(); });
    return () => { ++guestSeq.current; guestAbort.current?.abort(); clearInterval(timer); sub.remove(); };
  }, [guest, refreshGuest]);
  const markGuest = async (id: string) => {
    if (!guest) return;
    try { await markGuestMissionSeen(id); await refreshGuest(); }
    catch { setGuestSnapshot(old => ({ ...old, error: "Impossible de marquer cette notification comme lue." })); }
  };
  const current = snapshot.id === id && id ? snapshot : { list: empty, hidden: false, reason: '' };
  return { ...current, loading, error, refresh, mark, guestSnapshot, refreshGuest, markGuest, ...androidPush };
}
const Context = createContext<ReturnType<typeof useNotificationState> | null>(null);
export function NotificationsProvider({ children }: { children: ReactNode }) {
  const value = useNotificationState();
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useNotifications() { const value = useContext(Context); if (!value) throw new Error('NotificationsProvider manquant'); return value; }
