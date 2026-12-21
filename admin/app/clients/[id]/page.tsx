"use client";

import { AlertCircle, ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, FileText, Mail, MapPin, Phone, ShieldCheck, User, Wallet } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import AdminShell from "../../../components/AdminShell";
import { getClient, type ClientDetails } from "../../../services/admin-users.service";

const PAGE_SIZES = [3, 6, 9, 12];
const statusLabels: Record<string, string> = {
  DRAFT: "Brouillon", PUBLISHED: "Publiée", IN_PROGRESS: "En cours",
  COMPLETED: "Terminée", CANCELLED: "Annulée",
};

const formatDate = (value: string) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(new Date(value));
const formatBudget = (value: number | null) => value === null ? "Budget non renseigné" : `${new Intl.NumberFormat("fr-FR").format(value)} FCFA`;

export default function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [client, setClient] = useState<ClientDetails | null>(null);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);

  useEffect(() => { getClient(id).then(setClient).catch((value: Error) => setError(value.message)); }, [id]);

  const totalPages = Math.max(1, Math.ceil((client?.missions.length ?? 0) / pageSize));
  const publications = useMemo(() => client?.missions.slice((page - 1) * pageSize, page * pageSize) ?? [], [client, page, pageSize]);

  function changePageSize(value: number) { setPageSize(value); setPage(1); }

  return (
    <AdminShell title="Profil client" description="Informations du compte et publications du client.">
      <Link href="/clients" className="users-back"><ArrowLeft size={17} /> Retour aux clients</Link>
      {error ? <div className="admin-state-card admin-state-card--error"><AlertCircle /><h2>Profil indisponible</h2><p>{error}</p></div> : !client ? <div className="admin-state-card">Chargement du profil...</div> : <>
        <article className="user-profile">
          <header><div className="user-profile__avatar"><User size={32} /></div><div><span className="user-badge user-badge--verified">Client</span><h2>{client.fullName}</h2><p>Identifiant : {client.id}</p></div></header>
          <div className="user-profile__details">
            <div><Mail /><span>E-mail</span><strong>{client.email}</strong></div>
            <div><Phone /><span>Téléphone</span><strong>{client.phone || "Non renseigné"}</strong></div>
            <div><ShieldCheck /><span>Vérification</span><strong>{client.isEmailVerified ? "E-mail vérifié" : "E-mail non vérifié"}</strong></div>
            <div><CalendarDays /><span>Inscription</span><strong>{formatDate(client.createdAt)}</strong></div>
          </div>
        </article>

        <section className="activity-section">
          <div className="activity-heading"><div><span>Activité du client</span><h2>Publications ({client.missions.length})</h2></div><label>Afficher <select value={pageSize} onChange={(event) => changePageSize(Number(event.target.value))}>{PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}</select></label></div>
          {publications.length === 0 ? <div className="activity-empty"><FileText size={28} /><p>Ce client n’a encore publié aucune mission.</p></div> : <div className="activity-list">{publications.map((mission) => <article className="activity-card" key={mission.id}>
            <div className="activity-card__top"><div><span className={`mission-status mission-status--${mission.status.toLowerCase()}`}>{statusLabels[mission.status] || mission.status}</span><h3>{mission.title}</h3></div><time>{formatDate(mission.createdAt)}</time></div>
            <p>{mission.description}</p>
            <div className="activity-card__meta"><span><FileText size={15} />{mission.category}</span><span><MapPin size={15} />{mission.city}{mission.district ? `, ${mission.district}` : ""}</span><span><Wallet size={15} />{formatBudget(mission.budget)}</span></div>
          </article>)}</div>}
          {client.missions.length > 0 && <div className="activity-pagination"><span>Page {page} sur {totalPages}</span><div><button type="button" disabled={page === 1} onClick={() => setPage((value) => value - 1)}><ChevronLeft size={17} /> Précédente</button><button type="button" disabled={page === totalPages} onClick={() => setPage((value) => value + 1)}>Suivante <ChevronRight size={17} /></button></div></div>}
        </section>
      </>}
    </AdminShell>
  );
}
