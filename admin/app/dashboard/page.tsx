"use client";

import {
  BriefcaseBusiness,
  CircleX,
  ClipboardList,
  LoaderCircle,
  RefreshCw,
  UserCheck,
  Users,
} from "lucide-react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useState,
} from "react";

import AdminShell from "../../components/AdminShell";
import {
  getDashboardStatistics,
} from "../../services/admin.service";

import type {
  DashboardStatistics,
} from "../../types/admin";

function formatNumber(value: number) {
  return new Intl.NumberFormat("fr-FR").format(
    value,
  );
}

function AccountsPanel({ statistics }: { statistics: DashboardStatistics }) {
  const accounts = statistics.accounts;
  if (!accounts) return null;
  const registrations = accounts.registrations.reduce((total, day) => ({
    clients: total.clients + day.clients,
    providers: total.providers + day.providers,
  }), { clients: 0, providers: 0 });
  const groups = [
    { label: "Clients actifs", value: accounts.activeClients, total: statistics.clients, details: "Adresse e-mail vérifiée", href: "/clients" },
    { label: "Prestataires actifs", value: accounts.activeProviders, total: statistics.providers, details: "E-mail vérifié, profil validé et non masqué", href: "/prestataires?status=APPROVED" },
  ];
  const max = Math.max(1, ...accounts.registrations.map(day => day.total));
  return (
    <section className="dashboard-panel min-w-0">
      <h2 className="text-base font-bold text-[#082354]">Comptes actifs · {formatNumber(accounts.activeClients + accounts.activeProviders)}</h2>
      <p className="mt-1 text-xs text-slate-500">État actuel des comptes, indépendamment des connexions du jour.</p>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {groups.map(group => (
          <Link key={group.label} href={group.href} className="rounded-xl border border-slate-200 bg-slate-50 p-4 hover:border-blue-300">
            <span className="text-sm font-semibold text-slate-600">{group.label}</span>
            <div className="mt-2 flex flex-wrap items-baseline gap-2">
              <strong className="text-3xl font-bold text-[#082354]">{formatNumber(group.value)}</strong>
              <span className="text-sm text-slate-500">/ {formatNumber(group.total)} inscrits</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
              <div className="h-2 rounded-full bg-emerald-500" style={{width: `${group.total > 0 ? Math.min(100, group.value / group.total * 100) : 0}%`}} />
            </div>
            <p className="mt-2 text-xs text-slate-500">{group.details}</p>
          </Link>
        ))}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {[
          ["Clients non vérifiés", Math.max(0, statistics.clients - accounts.activeClients)],
          ["Prestataires avec e-mail vérifié", accounts.verifiedProviderAccounts],
          ["Prestataires visibles dans la recherche", accounts.visibleProviders],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-xl border border-slate-200 p-3">
            <span className="text-xs font-medium text-slate-500">{label}</span>
            <strong className="mt-1 block text-xl text-[#082354]">{formatNumber(Number(value))}</strong>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-slate-500">La visibilité respecte le statut du profil et le solde minimum configuré.</p>
      <div className="mt-5 border-t border-slate-100 pt-4">
        <div className="flex flex-wrap justify-between gap-2">
          <h3 className="text-sm font-bold text-[#082354]">Nouvelles inscriptions — 30 jours</h3>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#005BC4]" />{formatNumber(registrations.clients)} clients</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" />{formatNumber(registrations.providers)} prestataires</span>
          </div>
        </div>
        <div className="mt-3 flex h-24 items-end gap-1 rounded-lg bg-slate-50 px-2 pt-2" role="img" aria-label={`Inscriptions sur les 30 derniers jours : ${registrations.clients} clients, ${registrations.providers} prestataires`}>
          {accounts.registrations.map(day => (
            <div key={day.day} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={`${day.day} : ${day.clients} clients, ${day.providers} prestataires`}>
              <div className="bg-[#005BC4]" style={{height: `${day.clients / max * 100}%`}} />
              <div className="bg-emerald-500" style={{height: `${day.providers / max * 100}%`}} />
            </div>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-[11px] text-slate-500">
          <span>{accounts.registrations[0]?.day}</span>
          <span>{accounts.registrations.at(-1)?.day}</span>
        </div>
        <p className="mt-2 text-xs text-slate-500">Inscriptions encore présentes dans la base, tous statuts de validation confondus.</p>
      </div>
    </section>
  );
}

function DailyActivityPanel({
  activity,
  onRefresh,
}: {
  activity: DashboardStatistics["activity"];
  onRefresh: () => void;
}) {
  const [period, setPeriod] = useState<7 | 30>(7);
  const today = activity ? activity.days.find(day => day.day === activity.today) : undefined;
  const rows = (activity?.days ?? []).slice(-period).reverse();
  const dateFormatter = new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit", month: "short", year: "numeric", timeZone: "UTC",
  });
  const max = Math.max(1, ...rows.map(day => day.total));
  return (
    <section className="dashboard-panel min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#082354]">Utilisateurs actifs par jour</h2>
          <p className="mt-1 text-xs text-slate-500">
            Comptes uniques ayant utilisé DAYKARA avec une session authentifiée (heure du Mali).
          </p>
        </div>
        <button type="button" className="admin-primary-button" onClick={onRefresh}>
          <RefreshCw size={16} /> Actualiser
        </button>
      </div>
      {activity && today ? (
        <>
          <div className="my-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              ["Actifs aujourd’hui", today.total],
              ["Clients aujourd’hui", today.clients],
              ["Prestataires aujourd’hui", today.providers],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                <p className="text-xs font-medium text-slate-600">{label}</p>
                <strong className="mt-1 block text-2xl font-bold text-[#082354]">{formatNumber(Number(value))}</strong>
              </div>
            ))}
          </div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-medium text-slate-600">Activité quotidienne</span>
            <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
              {([7, 30] as const).map(value => (
                <button key={value} type="button" aria-pressed={period === value}
                  onClick={() => setPeriod(value)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold ${period === value ? "bg-white text-[#005BC4] shadow-sm" : "text-slate-500"}`}>
                  {value} jours
                </button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th scope="col" className="px-3 py-2.5 font-semibold">Date</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">Clients</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">Prestataires</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">Total</th>
                  <th scope="col" className="w-1/4 px-3 py-2.5 font-semibold">Activité</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map(day => (
                  <tr key={day.day}>
                    <th scope="row" className="whitespace-nowrap px-3 py-2.5 text-xs font-medium text-slate-700">
                      {day.day === activity.today ? "Aujourd’hui" : dateFormatter.format(new Date(day.day + "T00:00:00Z"))}
                    </th>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(day.clients)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(day.providers)}</td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-[#082354]">{formatNumber(day.total)}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                        <div className="bg-[#005BC4]" style={{ width: `${day.clients / max * 100}%` }} />
                        <div className="bg-emerald-500" style={{ width: `${day.providers / max * 100}%` }} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Un compte n’est compté qu’une fois par jour. Les visiteurs anonymes et les administrateurs sont exclus. Le suivi n’est pas rétroactif.
          </p>
        </>
      ) : (
        <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
          Les statistiques de connexion seront disponibles après la mise à jour du backend.
        </p>
      )}
    </section>
  );
}

export default function DashboardPage() {
  const [statistics, setStatistics] =
    useState<DashboardStatistics | null>(null);
  const [loading, setLoading] =
    useState(true);
  const [error, setError] =
    useState("");

  const loadStatistics = useCallback(
    async () => {
      try {
        setLoading(true);
        setError("");

        const response =
          await getDashboardStatistics();

        setStatistics(response);
      } catch (currentError) {
        setError(
          currentError instanceof Error
            ? currentError.message
            : "Impossible de charger les statistiques.",
        );
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadStatistics();
  }, [loadStatistics]);

  return (
    <AdminShell
      title="Tableau de bord"
      description="Vue d’ensemble de l’activité DAYKARA."
    >
      {loading && (
        <section className="admin-state-card">
          <LoaderCircle
            className="spinner"
            size={29}
          />

          <p>
            Chargement des statistiques...
          </p>
        </section>
      )}

      {!loading && error && (
        <section className="admin-state-card admin-state-card--error">
          <CircleX size={34} />

          <h2>
            Les données sont indisponibles
          </h2>

          <p>{error}</p>

          <button
            type="button"
            className="admin-primary-button"
            onClick={() =>
              void loadStatistics()
            }
          >
            <RefreshCw size={18} />
            Réessayer
          </button>
        </section>
      )}

      {!loading && !error && statistics && (
        <>
          <section className="dashboard-welcome">
            <div>
              <span className="dashboard-welcome__badge">
                Administration
              </span>

              <h2>
                Bienvenue dans votre espace de
                gestion
              </h2>

              <p>
                Surveillez l’activité et traitez les
                profils prestataires en attente de
                validation.
              </p>
            </div>

            <Link
              href="/prestataires?status=PENDING"
              className="admin-primary-link"
            >
              <UserCheck size={19} />
              Profils à vérifier
            </Link>
          </section>

          <section className="dashboard-statistics">
            <article className="statistic-card">
              <div className="statistic-card__icon statistic-card__icon--blue">
                <Users size={23} />
              </div>

              <div>
                <span>Clients</span>
                <strong>
                  {formatNumber(
                    statistics.clients,
                  )}
                </strong>
              </div>
            </article>

            <article className="statistic-card">
              <div className="statistic-card__icon statistic-card__icon--indigo">
                <BriefcaseBusiness size={23} />
              </div>

              <div>
                <span>Prestataires</span>
                <strong>
                  {formatNumber(
                    statistics.providers,
                  )}
                </strong>
              </div>
            </article>

            <article className="statistic-card">
              <div className="statistic-card__icon statistic-card__icon--green">
                <UserCheck size={23} />
              </div>

              <div>
                <span>Profils validés</span>
                <strong>
                  {formatNumber(
                    statistics.providerProfiles
                      .approved,
                  )}
                </strong>
              </div>
            </article>

            <article className="statistic-card">
              <div className="statistic-card__icon statistic-card__icon--orange">
                <ClipboardList size={23} />
              </div>

              <div>
                <span>Missions</span>
                <strong>
                  {formatNumber(
                    statistics.missions,
                  )}
                </strong>
              </div>
            </article>
          </section>

          <AccountsPanel statistics={statistics} />

          <DailyActivityPanel activity={statistics.activity} onRefresh={() => void loadStatistics()} />

          <section className="dashboard-grid">
            <article className="dashboard-panel">
              <div className="dashboard-panel__heading">
                <div>
                  <span className="dashboard-panel__eyebrow">
                    Modération
                  </span>

                  <h2>
                    État des profils
                  </h2>
                </div>

                <Link href="/prestataires">
                  Voir tous
                </Link>
              </div>

              <div className="verification-summary">
                <Link
                  href="/prestataires?status=PENDING"
                  className="verification-row"
                >
                  <span className="verification-row__status verification-row__status--pending" />

                  <div>
                    <strong>
                      En attente
                    </strong>
                    <span>
                      Profils à examiner
                    </span>
                  </div>

                  <b>
                    {formatNumber(
                      statistics.providerProfiles
                        .pending,
                    )}
                  </b>
                </Link>

                <Link
                  href="/prestataires?status=APPROVED"
                  className="verification-row"
                >
                  <span className="verification-row__status verification-row__status--approved" />

                  <div>
                    <strong>
                      Approuvés
                    </strong>
                    <span>
                      Profils actifs
                    </span>
                  </div>

                  <b>
                    {formatNumber(
                      statistics.providerProfiles
                        .approved,
                    )}
                  </b>
                </Link>

                <Link
                  href="/prestataires?status=REJECTED"
                  className="verification-row"
                >
                  <span className="verification-row__status verification-row__status--rejected" />

                  <div>
                    <strong>
                      Refusés
                    </strong>
                    <span>
                      Profils non retenus
                    </span>
                  </div>

                  <b>
                    {formatNumber(
                      statistics.providerProfiles
                        .rejected,
                    )}
                  </b>
                </Link>
              </div>
            </article>

            <article className="dashboard-panel dashboard-panel--highlight">
              <div className="dashboard-action-icon">
                <UserCheck size={29} />
              </div>

              <span className="dashboard-panel__eyebrow">
                Action prioritaire
              </span>

              <h2>
                {statistics.providerProfiles.pending >
                0
                  ? `${formatNumber(
                      statistics
                        .providerProfiles.pending,
                    )} profil${
                      statistics
                        .providerProfiles.pending >
                      1
                        ? "s"
                        : ""
                    } à vérifier`
                  : "Aucun profil en attente"}
              </h2>

              <p>
                Examinez les informations
                professionnelles avant d’autoriser
                les prestataires à proposer leurs
                services.
              </p>

              <Link
                href="/prestataires?status=PENDING"
                className="admin-secondary-link"
              >
                Ouvrir la file de validation
              </Link>
            </article>
          </section>
        </>
      )}
    </AdminShell>
  );
}