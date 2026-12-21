"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  BriefcaseBusiness, CalendarDays, ChevronLeft, ChevronRight,
  Eye, MapPin, RefreshCw, Search, X,
} from "lucide-react";
import {
  getAdminMission, getAdminMissions, missionImageUrl,
  type AdminMission, type AdminMissionDetail, type AdminMissionsResponse,
  type MissionOrigin, type MissionStatus,
} from "../../services/admin-missions.service";

const STATUSES: { value: MissionStatus | "ALL"; label: string }[] = [
  { value: "ALL", label: "Toutes" },
  { value: "PUBLISHED", label: "Publiées" },
  { value: "IN_PROGRESS", label: "En cours" },
  { value: "COMPLETED", label: "Terminées" },
  { value: "CANCELLED", label: "Annulées" },
  { value: "DRAFT", label: "Brouillons" },
];
const statusLabels: Record<MissionStatus, string> = {
  DRAFT: "Brouillon", PUBLISHED: "Publiée", IN_PROGRESS: "En cours",
  COMPLETED: "Terminée", CANCELLED: "Annulée",
};
const statusClasses: Record<MissionStatus, string> = {
  DRAFT: "bg-slate-100 text-slate-600",
  PUBLISHED: "bg-blue-50 text-blue-700",
  IN_PROGRESS: "bg-amber-50 text-amber-700",
  COMPLETED: "bg-emerald-50 text-emerald-700",
  CANCELLED: "bg-red-50 text-red-700",
};
const fmtNumber = new Intl.NumberFormat("fr-FR");
const fmtDate = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
function formatBudget(value: number | null) {
  return value == null ? "Non précisé" : `${fmtNumber.format(value)} FCFA`;
}
function formatDate(value?: string | null) {
  return value ? fmtDate.format(new Date(value)) : "—";
}
function clientLabel(mission: AdminMission) {
  return mission.client?.fullName || (mission.clientId === null ? "Client invité" : "Client DAYKARA");
}
function StatusBadge({ status }: { status: MissionStatus }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${statusClasses[status] || "bg-slate-100 text-slate-600"}`}>{statusLabels[status] || status}</span>;
}
function MissionTitle({ mission }: { mission: AdminMission }) {
  const url = missionImageUrl(mission.imageUrl);
  return <div className="flex min-w-0 items-center gap-3">
    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-blue-50 text-blue-700">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : <BriefcaseBusiness size={21} strokeWidth={1.8}/>}
    </div>
    <div className="min-w-0">
      <p className="break-words font-semibold leading-5 text-slate-900">{mission.title}</p>
      <p className="mt-1 text-xs text-slate-500">{mission.category}</p>
    </div>
  </div>;
}

export default function MissionsPage() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [origin, setOrigin] = useState<MissionOrigin | "ALL">("ALL");
  const [status, setStatus] = useState<MissionStatus | "ALL">("ALL");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState<AdminMissionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [detailId, setDetailId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminMissionDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError("");
    setResult(null);
    getAdminMissions({
      q: query, page, limit: 20,
      ...(status !== "ALL" ? { status } : {}),
      ...(origin !== "ALL" ? { origin } : {}),
    }, controller.signal).then(data => {
      if (controller.signal.aborted) return;
      if (page > data.totalPages) { setPage(data.totalPages); return; }
      setResult(data);
    }).catch(e => {
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Impossible de charger les missions.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [query, origin, status, page, refresh]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (detailId && !dialog.open) dialog.showModal();
    if (!detailId && dialog.open) dialog.close();
  }, [detailId]);

  useEffect(() => {
    if (!detailId) return;
    const controller = new AbortController();
    setDetail(null); setDetailError(""); setDetailLoading(true);
    getAdminMission(detailId, controller.signal).then(data => {
      if (!controller.signal.aborted) setDetail(data);
    }).catch(e => {
      if (!controller.signal.aborted) setDetailError(e instanceof Error ? e.message : "Impossible de charger la mission.");
    }).finally(() => {
      if (!controller.signal.aborted) setDetailLoading(false);
    });
    return () => controller.abort();
  }, [detailId]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1); setQuery(search.trim());
    setRefresh(n => n + 1);
  }

  function resetFilters() {
    setSearch(""); setQuery(""); setOrigin("ALL"); setStatus("ALL"); setPage(1);
    setRefresh(n => n + 1);
  }
  function openDetail(id: string) {
    setDetail(null); setDetailError(""); setDetailLoading(true); setDetailId(id);
  }
  const allCount = result ? Object.values(result.counts).reduce((total, n) => total + n, 0) : null;

  return (
    <main className="mx-auto w-full max-w-[1500px] min-w-0 px-4 py-6 text-slate-900 sm:px-6 lg:px-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Missions</h1>
          <p className="mt-1 text-sm text-slate-500">Consultez les missions publiées par les clients et les visiteurs.</p>
        </div>
        <button type="button" onClick={() => setRefresh(n => n + 1)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Actualiser
        </button>
      </header>

      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {STATUSES.map(item => {
          const active = status === item.value;
          const count = item.value === "ALL" ? allCount : result?.counts[item.value];
          return <button key={item.value} type="button" aria-pressed={active} onClick={() => { setStatus(item.value); setPage(1); }}
            className={`min-w-0 rounded-2xl border p-3 text-left transition-colors sm:p-4 ${active ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500" : "border-slate-200 bg-white hover:border-blue-200"}`}>
            <span className={`block text-xs font-semibold sm:text-sm ${active ? "text-blue-700" : "text-slate-500"}`}>{item.label}</span>
            <span className="mt-1 block text-2xl font-bold tabular-nums text-slate-900">{count == null ? "—" : fmtNumber.format(count)}</span>
          </button>;
        })}
      </div>

      <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 p-4 sm:p-5">
          <form onSubmit={submitSearch} className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Rechercher une mission</span>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18}/>
              <input type="search" value={search} maxLength={120} onChange={e => setSearch(e.target.value)} placeholder="Titre, catégorie, ville, client…"
                className="w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
            </label>
            <label className="min-w-0">
              <span className="sr-only">Type de client</span>
              <select value={origin} onChange={e => { setOrigin(e.target.value as MissionOrigin | "ALL"); setPage(1); }} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 lg:w-auto">
                <option value="ALL">Tous les clients</option>
                <option value="REGISTERED">Avec compte</option>
                <option value="GUEST">Sans compte</option>
              </select>
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="rounded-xl bg-[#005BC4] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">Rechercher</button>
              <button type="button" onClick={resetFilters} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">Réinitialiser</button>
            </div>
          </form>
        </div>

        {error ? <div className="p-5"><p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p><button onClick={() => setRefresh(n => n + 1)} className="mt-3 font-semibold text-blue-700">Réessayer</button></div>
          : loading ? <div role="status" className="flex min-h-48 items-center justify-center gap-2 p-6 text-sm text-slate-500"><RefreshCw size={18} className="animate-spin"/> Chargement des missions…</div>
          : result && !result.data.length ? <div className="flex min-h-52 flex-col items-center justify-center gap-2 p-6 text-center"><BriefcaseBusiness size={30} className="text-slate-400"/><h2 className="font-semibold">Aucune mission trouvée</h2><p className="text-sm text-slate-500">Essayez de modifier les filtres.</p><button onClick={resetFilters} className="mt-2 text-sm font-semibold text-blue-700">Voir toutes les missions</button></div>
          : result && <>
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-500">
                  <tr>{["Mission", "Client", "Localisation", "Budget", "Statut", "Publication", "Action"].map(label => <th key={label} scope="col" className="px-4 py-3 font-semibold">{label}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.data.map(mission => <tr key={mission.id} className="hover:bg-slate-50/70">
                    <td className="max-w-[280px] px-4 py-4"><MissionTitle mission={mission}/></td>
                    <td className="px-4 py-4"><p className="break-words font-medium">{clientLabel(mission)}</p><p className="mt-1 text-xs text-slate-500">{mission.clientId === null ? "Sans compte" : "Avec compte"}</p></td>
                    <td className="px-4 py-4"><span>{mission.city}</span>{mission.district && <p className="text-xs text-slate-500">{mission.district}</p>}</td>
                    <td className="whitespace-nowrap px-4 py-4 font-semibold">{formatBudget(mission.budget)}</td>
                    <td className="px-4 py-4"><StatusBadge status={mission.status}/></td>
                    <td className="whitespace-nowrap px-4 py-4 text-xs text-slate-600">{formatDate(mission.createdAt)}</td>
                    <td className="px-4 py-4"><button onClick={() => openDetail(mission.id)} aria-label={`Voir la mission ${mission.title}`} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50"><Eye size={16}/> Voir</button></td>
                  </tr>)}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-slate-100 lg:hidden">
              {result.data.map(mission => <article key={mission.id} className="p-4">
                <div className="flex items-start justify-between gap-3"><MissionTitle mission={mission}/><StatusBadge status={mission.status}/></div>
                <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                  <span>{clientLabel(mission)}</span><span className="inline-flex items-center gap-1"><MapPin size={12}/>{mission.city}{mission.district ? ", " + mission.district : ""}</span><span>{formatDate(mission.createdAt)}</span>
                </div>
                <div className="mt-4 flex items-center justify-between gap-3"><p className="font-semibold">{formatBudget(mission.budget)}</p><button onClick={() => openDetail(mission.id)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700"><Eye size={16}/> Détails</button></div>
              </article>)}
            </div>
            <nav aria-label="Pagination des missions" className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-4 text-sm">
              <span className="text-slate-500">{fmtNumber.format(result.total)} mission{result.total !== 1 ? "s" : ""} · Page {result.page}/{result.totalPages}</span>
              <div className="flex gap-2">
                <button type="button" disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 disabled:opacity-40"><ChevronLeft size={16}/> Précédent</button>
                <button type="button" disabled={page >= result.totalPages} onClick={() => setPage(p => p + 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 disabled:opacity-40">Suivant <ChevronRight size={16}/></button>
              </div>
            </nav>
          </>}
      </section>

      <dialog ref={dialogRef} onCancel={event => { event.preventDefault(); setDetailId(null); }} onClose={() => setDetailId(null)}
        aria-labelledby="mission-detail-title" className="fixed inset-0 m-auto max-h-[90dvh] w-11/12 max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-slate-950/55">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-100 bg-white p-5">
          <h2 id="mission-detail-title" className="text-lg font-bold">Détails de la mission</h2>
          <button autoFocus type="button" aria-label="Fermer" onClick={() => setDetailId(null)} className="rounded-lg border border-slate-200 p-2 text-slate-600"><X size={19}/></button>
        </header>
        <div className="p-5">
          {detailLoading ? <p role="status" className="py-8 text-center text-sm text-slate-500">Chargement…</p> : detailError ? <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{detailError}</p> : detail && <>
            <div className="mb-4 flex items-start justify-between gap-3"><h3 className="break-words text-xl font-bold">{detail.title}</h3><StatusBadge status={detail.status}/></div>
            {missionImageUrl(detail.imageUrl) && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={missionImageUrl(detail.imageUrl)!} alt="Photo de la mission" className="mb-5 max-h-72 w-full rounded-xl bg-slate-100 object-contain"/>
            )}
            <p className="mb-5 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{detail.description}</p>
            <dl className="grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
              <div><dt className="text-xs text-slate-500">Catégorie</dt><dd className="mt-1 font-semibold">{detail.category}</dd></div>
              <div><dt className="text-xs text-slate-500">Budget</dt><dd className="mt-1 font-semibold">{formatBudget(detail.budget)}</dd></div>
              <div><dt className="text-xs text-slate-500">Client</dt><dd className="mt-1 font-semibold">{clientLabel(detail)}</dd></div>
              <div><dt className="text-xs text-slate-500">Prestataire affecté</dt><dd className="mt-1 font-semibold">{detail.assignedProvider?.user.fullName || "Non attribué"}</dd></div>
              <div><dt className="text-xs text-slate-500">Localisation</dt><dd className="mt-1 font-semibold">{detail.city}{detail.district ? ", " + detail.district : ""}</dd></div>
              <div><dt className="text-xs text-slate-500">Publication</dt><dd className="mt-1 flex items-center gap-1 font-semibold"><CalendarDays size={15}/>{formatDate(detail.createdAt)}</dd></div>
              {detail.completedAt && <div><dt className="text-xs text-slate-500">Terminée le</dt><dd className="mt-1 font-semibold">{formatDate(detail.completedAt)}</dd></div>}
              {detail.cancellationStatus === "PENDING" && <div><dt className="text-xs text-slate-500">Annulation</dt><dd className="mt-1 font-semibold text-amber-700">Demande en attente</dd></div>}
            </dl>
            <p className="mt-4 break-all text-xs text-slate-400">Référence : {detail.id}</p>
          </>}
        </div>
      </dialog>
    </main>
  );
}
