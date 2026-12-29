"use client";

import { Bell, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest } from "../services/api";

type Notice = { id: string; title: string; message: string; readAt: string | null; createdAt: string };
type Notices = { notifications: Notice[]; unreadCount: number };
const empty: Notices = { notifications: [], unreadCount: 0 };

export default function AdminNotificationBell() {
  const [list, setList] = useState<Notices>(empty);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [marking, setMarking] = useState(false);
  const request = useRef<AbortController | null>(null);
  const alive = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const refresh = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError("");
    try {
      const next = await apiRequest<Notices>("/notifications", {
        authenticated: true, signal: controller.signal, cache: "no-store",
      });
      if (alive.current && !controller.signal.aborted) setList(next);
    } catch {
      if (alive.current && !controller.signal.aborted) setError("Notifications indisponibles.");
    } finally {
      if (alive.current && !controller.signal.aborted) setLoading(false);
    }
  }, []);
  useEffect(() => {
    alive.current = true;
    void refresh();
    const interval = window.setInterval(() => { if (!document.hidden) void refresh(); }, 30000);
    const onVisibility = () => { if (!document.hidden) void refresh(); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      alive.current = false;
      request.current?.abort();
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refresh]);
  useEffect(() => {
    if (!open) return;
    closeButton.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function mark(id?: string) {
    if (marking) return;
    setMarking(true);
    try {
      await apiRequest(id ? `/notifications/${encodeURIComponent(id)}/read` : "/notifications/read-all",
        { authenticated: true, method: "PATCH" });
      if (alive.current) await refresh();
    } catch {
      if (alive.current) setError("Impossible de marquer la notification comme lue.");
    } finally {
      if (alive.current) setMarking(false);
    }
  }
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  return (
    <div className="relative shrink-0">
      <button ref={trigger} type="button" aria-label={`Notifications, ${list.unreadCount} non lues`}
        aria-expanded={open} onClick={() => { setOpen(value => !value); if (!open) void refresh(); }}
        className="relative grid h-11 w-11 place-items-center rounded-xl border border-slate-200 bg-white text-blue-800 hover:bg-blue-50">
        <Bell size={22} />
        {list.unreadCount > 0 && <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-red-600 px-1 text-center text-xs font-bold leading-5 text-white">
          {list.unreadCount > 99 ? "99+" : list.unreadCount}
        </span>}
      </button>
      {open && <>
        <button type="button" tabIndex={-1} aria-label="Fermer les notifications" onClick={close}
          className="fixed inset-0 z-40 cursor-default bg-slate-900/15" />
        <section role="dialog" aria-label="Notifications" className="fixed right-3 top-20 z-50 flex max-h-[calc(100dvh-6rem)] w-[calc(100vw-1.5rem)] max-w-[390px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:absolute sm:right-0 sm:top-14">
          <div className="flex items-center justify-between border-b border-slate-100 p-4">
            <h2 className="text-base font-bold text-slate-900">Notifications</h2>
            <button ref={closeButton} type="button" onClick={close} aria-label="Fermer" className="rounded-lg p-2 hover:bg-slate-100"><X size={19} /></button>
          </div>
          <div className="flex flex-wrap gap-3 px-4 py-3 text-xs font-semibold text-blue-700">
            <button type="button" disabled={loading} onClick={() => void refresh()}>Actualiser</button>
            {list.unreadCount > 0 && <button type="button" disabled={marking} onClick={() => void mark()}>Tout marquer comme lu</button>}
            <Link href="/prestataires" onClick={close}>Voir les prestataires</Link>
          </div>
          {error && <div role="alert" className="px-4 pb-2 text-sm text-red-700">{error}</div>}
          <div className="min-h-0 overflow-y-auto px-3 pb-3">
            {!list.notifications.length && <div className="p-4 text-sm text-slate-500">{loading ? "Chargement…" : "Aucune notification."}</div>}
            {list.notifications.map(item => (
              <article key={item.id} className={`mb-2 rounded-xl border border-slate-200 p-3 ${item.readAt ? "bg-white" : "bg-blue-50"}`}>
                <div className="flex items-start gap-2">
                  {!item.readAt && <span aria-label="Non lue" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-600" />}
                  <strong className="text-sm text-slate-900">{item.title}</strong>
                </div>
                <div className="mt-1 break-words text-sm leading-relaxed text-slate-600">{item.message}</div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString("fr-FR")}</time>
                  {!item.readAt && <button type="button" className="font-semibold text-blue-700" disabled={marking} onClick={() => void mark(item.id)}>Marquer comme lue</button>}
                </div>
              </article>
            ))}
          </div>
        </section>
      </>}
    </div>
  );
}
