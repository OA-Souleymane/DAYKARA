"use client";

import {
  AlertCircle,
  Eye,
  Search,
  Users,
} from "lucide-react";
import Link from "next/link";
import {
  useEffect,
  useMemo,
  useState,
} from "react";
import AdminShell from "../../components/AdminShell";
import { getClients, type ManagedUser } from "../../services/admin-users.service";

export default function ClientsPage() {
  const [clients, setClients] = useState<ManagedUser[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getClients()
      .then(setClients)
      .catch((value: Error) => setError(value.message))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return clients;
    return clients.filter((client) =>
      [client.fullName, client.email, client.phone]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(query)),
    );
  }, [clients, search]);

  return (
    <AdminShell title="Clients" description="Consultez les comptes clients DAYKARA.">
      <section className="users-toolbar">
        <div><strong>{clients.length}</strong><span>clients inscrits</span></div>
        <label className="users-search"><Search size={18} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nom, e-mail ou téléphone" /></label>
      </section>

      {loading ? <div className="admin-state-card">Chargement des clients...</div> : error ? (
        <div className="admin-state-card admin-state-card--error"><AlertCircle /><h2>Chargement impossible</h2><p>{error}</p></div>
      ) : filtered.length === 0 ? (
        <div className="admin-state-card"><Users /><h2>Aucun client trouvé</h2><p>Modifiez votre recherche pour afficher d’autres résultats.</p></div>
      ) : (
        <div className="users-grid">
          {filtered.map((client) => (
            <article className="user-card" key={client.id}>
              <div className="user-card__avatar">{client.fullName.slice(0, 2).toUpperCase()}</div>
              <div className="user-card__body"><span className={client.isEmailVerified ? "user-badge user-badge--verified" : "user-badge"}>{client.isEmailVerified ? "Compte vérifié" : "Non vérifié"}</span><h2>{client.fullName}</h2><p>{client.email}</p><p>{client.phone || "Téléphone non renseigné"}</p></div>
              <Link href={`/clients/${client.id}`} className="user-card__link"><Eye size={17} /> Voir le profil</Link>
            </article>
          ))}
        </div>
      )}
    </AdminShell>
  );
}