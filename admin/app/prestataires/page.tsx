"use client";

import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  Mail,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  Star,
  UserRoundSearch,
  X,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import {
  useRouter,
  useSearchParams,
} from "next/navigation";
import {
  Suspense,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import AdminShell from "../../components/AdminShell";
import { clearAdminSession } from "../../services/auth.service";
import { AdminProvidersApiError, type ProviderVerificationStatus } from "../../services/admin-providers.service";
import {
  getAdminProviderAccounts,
  getProviderAccountStatus,
  type AdminProviderAccount,
  type ProviderAccountProfile,
  type ProviderAccountStatus,
} from "../../services/admin-provider-accounts.service";

type ListedProvider = ProviderAccountProfile & { user: AdminProviderAccount };

type StatusFilter = "ALL" | ProviderAccountStatus;

const statusOptions: Array<{
  value: StatusFilter;
  label: string;
}> = [
  {
    value: "ALL",
    label: "Tous",
  },
  {
    value: "INCOMPLETE",
    label: "Profils incomplets",
  },
  {
    value: "PENDING",
    label: "En attente",
  },
  {
    value: "APPROVED",
    label: "Validés",
  },
  {
    value: "REJECTED",
    label: "Refusés",
  },
];

const statusLabels: Record<
  ProviderVerificationStatus,
  string
> = {
  PENDING: "En attente",
  APPROVED: "Validé",
  REJECTED: "Refusé",
};

const pageSizeOptions = [3, 6, 9, 12];

function normalizeStatus(
  value: string | null | undefined,
): ProviderVerificationStatus {
  if (
    value === "APPROVED" ||
    value === "REJECTED"
  ) {
    return value;
  }

  return "PENDING";
}

function normalizeStatusFilter(
  value: string | null,
): StatusFilter {
  if (
    value === "INCOMPLETE" ||
    value === "PENDING" ||
    value === "APPROVED" ||
    value === "REJECTED"
  ) {
    return value;
  }

  return "ALL";
}

function normalizeSearchValue(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function getInitials(
  fullName?: string | null,
) {
  if (!fullName) {
    return "PR";
  }

  const words = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) {
    return "PR";
  }

  if (words.length === 1) {
    return words[0]
      .slice(0, 2)
      .toUpperCase();
  }

  return `${words[0][0]}${
    words[words.length - 1][0]
  }`.toUpperCase();
}

function formatDate(
  value?: string | null,
) {
  if (!value) {
    return "Date inconnue";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date inconnue";
  }

  return new Intl.DateTimeFormat(
    "fr-FR",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
    },
  ).format(date);
}

function formatPrice(
  value:
    | number
    | string
    | null
    | undefined,
) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "Non renseigné";
  }

  const numericValue = Number(value);

  if (Number.isNaN(numericValue)) {
    return "Non renseigné";
  }

  return `${new Intl.NumberFormat(
    "fr-FR",
  ).format(numericValue)} FCFA`;
}

function ProvidersContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const activeStatus =
    normalizeStatusFilter(
      searchParams.get("status"),
    );

  const [providers, setProviders] =
    useState<AdminProviderAccount[]>([]);

  const [search, setSearch] =
    useState("");

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState<string | null>(null);

  const [page, setPage] =
    useState(1);

  const [pageSize, setPageSize] =
    useState(6);

  const loadProviders =
    useCallback(async () => {
      setLoading(true);
      setError(null);

      try {
        const result =
          await getAdminProviderAccounts();

        setProviders(
          Array.isArray(result)
            ? result
            : [],
        );
      } catch (caughtError) {
        if (
          caughtError instanceof
            AdminProvidersApiError &&
          (caughtError.status === 401 ||
            caughtError.status === 403)
        ) {
          clearAdminSession();
          router.replace("/connexion");
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Impossible de charger les prestataires.",
        );
      } finally {
        setLoading(false);
      }
    }, [router]);

  useEffect(() => {
    void loadProviders();
  }, [loadProviders]);

  useEffect(() => {
    setPage(1);
  }, [
    activeStatus,
    search,
    pageSize,
  ]);

  const counts = useMemo(() => {
    const result: Record<
      StatusFilter,
      number
    > = {
      ALL: 0,
      INCOMPLETE: 0,
      PENDING: 0,
      APPROVED: 0,
      REJECTED: 0,
    };

    providers.forEach((provider) => {
      const status = getProviderAccountStatus(provider);

      result.ALL += 1;
      result[status] += 1;
    });

    return result;
  }, [providers]);

  const visibleProviders =
    useMemo(() => {
      const query =
        normalizeSearchValue(search);

      return providers.filter(
        (provider) => {
          const status = getProviderAccountStatus(provider);

          const matchesStatus =
            activeStatus === "ALL" ||
            status === activeStatus;

          if (!matchesStatus) {
            return false;
          }

          if (!query) {
            return true;
          }

          const searchableContent = [
            provider.fullName,
            provider.email,
            provider.phone,
            provider.providerProfile?.jobTitle,
            provider.providerProfile?.category,
            provider.providerProfile?.city,
            provider.providerProfile?.district,
          ]
            .filter(Boolean)
            .join(" ");

          return normalizeSearchValue(
            searchableContent,
          ).includes(query);
        },
      );
    }, [
      activeStatus,
      providers,
      search,
    ]);

  const totalPages = Math.max(
    1,
    Math.ceil(
      visibleProviders.length /
        pageSize,
    ),
  );

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const paginatedProviders =
    useMemo(() => {
      const start =
        (page - 1) * pageSize;

      return visibleProviders.slice(
        start,
        start + pageSize,
      );
    }, [
      page,
      pageSize,
      visibleProviders,
    ]);

  function changeStatus(
    status: StatusFilter,
  ) {
    const params =
      new URLSearchParams(
        searchParams.toString(),
      );

    if (status === "ALL") {
      params.delete("status");
    } else {
      params.set("status", status);
    }

    const query = params.toString();

    router.replace(
      query
        ? `/prestataires?${query}`
        : "/prestataires",
      {
        scroll: false,
      },
    );
  }

  function clearFilters() {
    setSearch("");
    setPage(1);
    changeStatus("ALL");
  }

  return (
    <AdminShell
      title="Prestataires"
      description="Consultez et vérifiez les profils professionnels."
    >
      <section className="providers-heading">
        <div>
          <span className="providers-heading__eyebrow">
            Gestion des profils
          </span>

          <h2>
            Liste des prestataires
          </h2>

          <p>
            Retrouvez tous les comptes prestataires, y compris ceux qui n’ont pas encore complété leur profil professionnel.
          </p>
        </div>

        <div className="providers-heading__count">
          <UserRoundSearch size={24} />

          <div>
            <strong>
              {providers.length}
            </strong>

            <span>
              prestataires inscrits
            </span>
          </div>
        </div>
      </section>

      <section className="providers-toolbar">
        <div
          className="providers-tabs"
          aria-label="Filtrer les prestataires"
        >
          {statusOptions.map(
            (option) => (
              <button
                key={option.value}
                type="button"
                className={`providers-tab ${
                  activeStatus ===
                  option.value
                    ? "providers-tab--active"
                    : ""
                }`}
                onClick={() =>
                  changeStatus(
                    option.value,
                  )
                }
              >
                {option.label}

                <span>
                  {
                    counts[
                      option.value
                    ]
                  }
                </span>
              </button>
            ),
          )}
        </div>

        <label className="providers-search">
          <Search size={17} />

          <input
            type="search"
            value={search}
            placeholder="Nom, métier, ville, téléphone..."
            onChange={(event) =>
              setSearch(
                event.target.value,
              )
            }
          />

          {search && (
            <button
              type="button"
              aria-label="Effacer la recherche"
              onClick={() =>
                setSearch("")
              }
            >
              <X size={16} />
            </button>
          )}
        </label>
      </section>

      {loading ? (
        <section className="providers-state">
          <LoaderCircle
            className="spinner"
            size={32}
          />

          <span>
            Chargement des
            prestataires...
          </span>
        </section>
      ) : error ? (
        <section className="providers-state providers-state--error">
          <XCircle size={34} />

          <h2>
            Chargement impossible
          </h2>

          <p>{error}</p>

          <button
            type="button"
            onClick={() =>
              void loadProviders()
            }
          >
            Réessayer
          </button>
        </section>
      ) : visibleProviders.length ===
        0 ? (
        <section className="providers-empty">
          <div className="providers-empty__icon">
            <UserRoundSearch
              size={29}
            />
          </div>

          <h2>
            Aucun prestataire trouvé
          </h2>

          <p>
            Aucun profil ne correspond
            au statut et à la recherche
            sélectionnés.
          </p>

          {(search ||
            activeStatus !== "ALL") && (
            <button
              type="button"
              onClick={clearFilters}
            >
              Effacer les filtres
            </button>
          )}
        </section>
      ) : (
        <>
          <div className="providers-results-heading">
            <div>
              <ShieldCheck size={17} />

              <span>
                {
                  visibleProviders.length
                }{" "}
                résultat
                {visibleProviders.length >
                1
                  ? "s"
                  : ""}
              </span>
            </div>

            <p>
              Liste actualisée depuis
              l’administration
            </p>
          </div>

          <section className="providers-grid">
            {paginatedProviders.map(account =>
              !account.providerProfile || getProviderAccountStatus(account) === "INCOMPLETE" ? (
                <IncompleteProviderCard key={account.id} account={account} />
              ) : (
                <ProviderCard key={account.id} provider={{ ...account.providerProfile, user: account }} />
              ),
            )}
          </section>

          <section className="providers-pagination">
            <label>
              Éléments par page

              <select
                value={pageSize}
                onChange={(event) =>
                  setPageSize(
                    Number(
                      event.target
                        .value,
                    ),
                  )
                }
              >
                {pageSizeOptions.map(
                  (size) => (
                    <option
                      key={size}
                      value={size}
                    >
                      {size}
                    </option>
                  ),
                )}
              </select>
            </label>

            <span>
              Page {page} sur{" "}
              {totalPages}
            </span>

            <div>
              <button
                type="button"
                disabled={page === 1}
                onClick={() =>
                  setPage(
                    (currentPage) =>
                      Math.max(
                        1,
                        currentPage - 1,
                      ),
                  )
                }
              >
                Précédente
              </button>

              <button
                type="button"
                disabled={
                  page === totalPages
                }
                onClick={() =>
                  setPage(
                    (currentPage) =>
                      Math.min(
                        totalPages,
                        currentPage + 1,
                      ),
                  )
                }
              >
                Suivante
              </button>
            </div>
          </section>
        </>
      )}
    </AdminShell>
  );
}

function ProviderCard({
  provider,
}: {
  provider: ListedProvider;
}) {
  const status = normalizeStatus(
    provider.verificationStatus,
  );

  const StatusIcon =
    status === "APPROVED"
      ? CheckCircle2
      : status === "REJECTED"
        ? XCircle
        : Clock3;

  const statusClass =
    status.toLowerCase();

  const fullName =
    provider.user?.fullName ||
    "Prestataire";

  const email =
    provider.user?.email ||
    "E-mail non renseigné";

  const numericExperience =
    provider.experience === null ||
    provider.experience === undefined
      ? null
      : Number(provider.experience);

  const validExperience =
    numericExperience !== null &&
    !Number.isNaN(
      numericExperience,
    )
      ? numericExperience
      : null;

  const rating = Number(
    provider.rating ?? 0,
  );

  const safeRating =
    Number.isNaN(rating)
      ? 0
      : rating;

  return (
    <article className="provider-card">
      <div className="provider-card__top">
        <div className="provider-identity">
          <div className="provider-avatar">
            {getInitials(fullName)}
          </div>

          <div className="provider-identity__content">
            <div className="provider-identity__name">
              <h2>{fullName}</h2>

              {provider.isVerified && (
                <CheckCircle2
                  size={15}
                />
              )}
            </div>

            <p>{email}</p>
          </div>
        </div>

        <span
          className={`provider-status provider-status--${statusClass}`}
        >
          <StatusIcon size={13} />
          {statusLabels[status]}
        </span>
      </div>

      <div className="provider-card__profession">
        <div className="provider-card__profession-icon">
          <BriefcaseBusiness
            size={19}
          />
        </div>

        <div>
          <strong>
            {provider.jobTitle ||
              "Métier non renseigné"}
          </strong>

          <span>
            {provider.category ||
              "Catégorie non renseignée"}
          </span>
        </div>
      </div>

      <div className="provider-card__information">
        <ProviderInfo
          icon={<MapPin size={15} />}
          label="Localisation"
          value={
            provider.city
              ? provider.district
                ? `${provider.city}, ${provider.district}`
                : provider.city
              : "Non renseignée"
          }
        />

        <ProviderInfo
          icon={<Phone size={15} />}
          label="Téléphone"
          value={
            provider.user?.phone ||
            "Non renseigné"
          }
        />

        <ProviderInfo
          icon={<Mail size={15} />}
          label="E-mail"
          value={email}
        />
      </div>

      <div className="provider-card__metrics">
        <div>
          <span>
            Tarif à partir de
          </span>

          <strong>
            {formatPrice(
              provider.priceFrom,
            )}
          </strong>
        </div>

        <div>
          <span>Expérience</span>

          <strong>
            {validExperience === null
              ? "Non renseignée"
              : `${validExperience} an${
                  validExperience > 1
                    ? "s"
                    : ""
                }`}
          </strong>
        </div>

        <div>
          <span>Missions</span>

          <strong>
            {Number(
              provider.missionsDone ??
                0,
            )}
          </strong>
        </div>

        <div>
          <span>Note</span>

          <strong className="provider-rating">
            <Star size={13} />
            {safeRating.toFixed(1)}
          </strong>
        </div>
      </div>

      <div className="provider-card__footer">
        <span>
          Inscrit le{" "}
          {formatDate(
            provider.user.createdAt,
          )}
        </span>

        <Link
          className="provider-details-link"
          href={`/prestataires/${provider.id}`}
        >
          Voir le profil
          <ArrowRight size={14} />
        </Link>
      </div>
    </article>
  );
}

function IncompleteProviderCard({ account }: { account: AdminProviderAccount }) {
  const profile = account.providerProfile;
  return (
    <article className="provider-card">
      <div className="provider-card__top">
        <div className="provider-identity">
          <div className="provider-avatar">{getInitials(account.fullName)}</div>
          <div className="provider-identity__content">
            <div className="provider-identity__name"><h2>{account.fullName}</h2></div>
            <p>{account.email}</p>
          </div>
        </div>
        <span className="provider-status provider-status--pending">
          <Clock3 size={13} /> Profil incomplet
        </span>
      </div>
      <div className="provider-card__profession">
        <div className="provider-card__profession-icon"><BriefcaseBusiness size={19} /></div>
        <div>
          <strong>{profile?.jobTitle || "Métier non renseigné"}</strong>
          <span>{profile ? "Informations obligatoires manquantes" : "Aucun profil professionnel créé"}</span>
        </div>
      </div>
      <div className="provider-card__information">
        <ProviderInfo icon={<Phone size={15} />} label="Téléphone" value={account.phone || "Non renseigné"} />
        <ProviderInfo icon={<Mail size={15} />} label="E-mail" value={account.email} />
        <ProviderInfo icon={<ShieldCheck size={15} />} label="Compte" value={account.isEmailVerified ? "E-mail vérifié" : "E-mail non vérifié"} />
        {profile?.city && <ProviderInfo icon={<MapPin size={15} />} label="Ville" value={profile.city} />}
      </div>
      <div className="provider-card__footer">
        <span>Inscrit le {formatDate(account.createdAt)}</span>
        {profile ? (
          <Link className="provider-details-link" href={`/prestataires/${profile.id}`}>
            Voir le profil <ArrowRight size={14} />
          </Link>
        ) : <span>En attente de la création du profil</span>}
      </div>
    </article>
  );
}

function ProviderInfo({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="provider-information-item">
      {icon}

      <div>
        <span>{label}</span>

        <strong title={value}>
          {value}
        </strong>
      </div>
    </div>
  );
}

function PrestatairesFallback() {
  return (
    <main className="admin-page-loader">
      <LoaderCircle
        className="spinner"
        size={32}
      />

      <span>
        Chargement des prestataires...
      </span>
    </main>
  );
}

export default function PrestatairesPage() {
  return (
    <Suspense
      fallback={
        <PrestatairesFallback />
      }
    >
      <ProvidersContent />
    </Suspense>
  );
}