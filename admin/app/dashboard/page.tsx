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