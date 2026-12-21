"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getAccess } from "../../../services/security.service";
import { adminMissionPhotoUrl, getMissionPhotos, removeMissionPhoto, type AdminMissionPhoto, type AdminMissionPhotosResponse } from "../../../services/admin-mission-photos.service";

const statusLabels: Record<string, string> = {
  DRAFT: "Brouillon", PUBLISHED: "Publiée", IN_PROGRESS: "En cours", COMPLETED: "Terminée", CANCELLED: "Annulée",
};

export default function MissionPhotosPage() {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<AdminMissionPhotosResponse | null>(null);
  const [canRemove, setCanRemove] = useState(false);
  const [busy, setBusy] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<AdminMissionPhoto | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [notice, setNotice] = useState("");
  const generation = useRef(0);

  const load = useCallback(async (p: number) => {
    const seq = ++generation.current;
    setBusy(true); setError(""); setResult(null);
    try {
      const access = await getAccess();
      if (!access.superAdmin && !access.permissions.includes("missions.photos.read")) throw new Error("Permission missions.photos.read requise.");
      const data = await getMissionPhotos(p);
      if (seq !== generation.current) return;
      setCanRemove(access.superAdmin || access.permissions.includes("missions.photos.remove"));
      if (p > data.totalPages) { setPage(data.totalPages); return; }
      setResult(data);
    } catch (e) {
      if (seq === generation.current) setError(e instanceof Error ? e.message : "Chargement impossible.");
    } finally { if (seq === generation.current) setBusy(false); }
  }, []);
  useEffect(() => { void load(page); return () => { generation.current++; }; }, [page, load]);
  useEffect(() => {
    if (!selected) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !deleting) { setSelected(null); setConfirm(false); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, deleting]);

  async function remove() {
    if (!selected || !canRemove || deleting) return;
    setDeleting(true); setError(""); setNotice("");
    try {
      await removeMissionPhoto(selected);
      setSelected(null); setConfirm(false); setNotice("La photo a été retirée et l’opération journalisée.");
      await load(page);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Suppression impossible.");
      setConfirm(false);
    } finally { setDeleting(false); }
  }

  return <main className="mx-auto max-w-7xl px-4 py-8 text-slate-900 sm:px-8">
    <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-bold">Photos des missions</h1><p className="mt-1 text-sm text-slate-500">Consulter et modérer les images publiées par les clients.</p></div>
      <button disabled={busy || deleting} onClick={() => void load(page)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold disabled:opacity-50">Actualiser</button>
    </header>
    {notice && <p role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-green-800">{notice}</p>}
    {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-red-800">{error}</p>}
    {busy ? <p className="py-12 text-center text-slate-500">Chargement…</p> : result && <>
      <p className="mb-4 text-sm text-slate-500">{result.total} mission{result.total !== 1 ? "s" : ""} avec photo</p>
      {!result.data.length ? <div className="rounded-2xl border border-slate-200 p-10 text-center text-slate-500">Aucune photo à afficher.</div> :
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {result.data.map(m => <article key={m.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <button onClick={() => { setSelected(m); setConfirm(false); setError(""); }} className="block w-full bg-slate-100" aria-label={`Voir la photo : ${m.title}`}>
              {/* Image distante provenant de l'API; pas de configuration Next Image requise. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={adminMissionPhotoUrl(m.imageUrl) ?? undefined} alt={`Photo de ${m.title}`} loading="lazy" className="h-44 w-full object-cover" />
            </button>
            <div className="space-y-2 p-4">
              <h2 className="break-words font-bold">{m.title}</h2>
              <p className="text-sm text-slate-500">{m.client?.fullName ?? 'Client invité'} · {m.city} · {m.category}</p>
              <p className="text-sm">{statusLabels[m.status] ?? m.status} · {Math.ceil(m.imageSize / 1024)} Ko · {m.imageWidth} × {m.imageHeight}</p>
              <button onClick={() => { setSelected(m); setConfirm(false); setError(""); }} className="text-sm font-semibold text-blue-700">Voir la photo</button>
            </div>
          </article>)}
        </div>}
      <nav aria-label="Pagination" className="mt-6 flex items-center justify-center gap-4 text-sm">
        <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="rounded-xl border px-4 py-2 disabled:opacity-40">Précédent</button>
        <span>{page} / {result.totalPages}</span>
        <button disabled={page >= result.totalPages} onClick={() => setPage(p => p + 1)} className="rounded-xl border px-4 py-2 disabled:opacity-40">Suivant</button>
      </nav>
    </>}
    {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4" role="presentation">
      <section role="dialog" aria-modal="true" aria-labelledby="photo-dialog-title" className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
        <div className="mb-3 flex items-start justify-between gap-4"><h2 id="photo-dialog-title" className="break-words text-lg font-bold">{selected.title}</h2>
          <button disabled={deleting} onClick={() => { setSelected(null); setConfirm(false); }} className="rounded-lg border px-3 py-2 text-sm">Fermer</button></div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={adminMissionPhotoUrl(selected.imageUrl) ?? undefined} alt={`Photo de ${selected.title}`} className="max-h-[55vh] w-full rounded-xl bg-slate-100 object-contain" />
        {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {canRemove && <div className="mt-4">
          {confirm && <p className="mb-3 text-sm text-slate-600">Supprimer définitivement cette photo ? La mission et ses données financières seront conservées.</p>}
          <div className="flex flex-wrap justify-end gap-2">
            {confirm && <button disabled={deleting} onClick={() => setConfirm(false)} className="rounded-xl border px-4 py-2 text-sm">Annuler</button>}
            <button disabled={deleting} onClick={() => confirm ? void remove() : setConfirm(true)} className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{deleting ? "Suppression…" : confirm ? "Confirmer la suppression" : "Retirer la photo"}</button>
          </div>
        </div>}
      </section>
    </div>}
  </main>;
}
