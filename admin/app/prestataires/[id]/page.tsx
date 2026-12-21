"use client";

import "./provider-details.css";

import {
  AlertCircle,
  ArrowLeft,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Gem,
  Gift,
  LoaderCircle,
  Mail,
  MapPin,
  Phone,
  Star,
  UserRound,
  Wallet,
  X,
  XCircle,
} from "lucide-react";

import Link from "next/link";
import { useParams } from "next/navigation";

import {
  useEffect,
  useMemo,
  useState,
} from "react";

import AdminShell from "../../../components/AdminShell";

import {
  approveAdminProvider,
  getAdminProvider,
  grantAdminProviderGems,
  rejectAdminProvider,
  type AdminProvider,
} from "../../../services/admin-providers.service";

const PAGE_SIZES = [
  3,
  6,
  9,
  12,
];

const STATUS_LABELS: Record<
  string,
  string
> = {
  PENDING: "En attente",
  APPROVED: "Validé",
  REJECTED: "Refusé",
};

const GEM_TYPE_LABELS: Record<
  string,
  string
> = {
  BONUS: "Bonus",
  PURCHASE: "Achat",
  CONSUMPTION: "Consommation",
  REFUND: "Remboursement",
  ADJUSTMENT: "Ajustement",
};

const formatDate = (
  value: string,
) =>
  new Intl.DateTimeFormat(
    "fr-FR",
    {
      dateStyle: "long",
    },
  ).format(
    new Date(value),
  );

const formatDateTime = (
  value: string,
) =>
  new Intl.DateTimeFormat(
    "fr-FR",
    {
      dateStyle: "long",
      timeStyle: "short",
    },
  ).format(
    new Date(value),
  );

const formatBudget = (
  value: number | null,
) =>
  value === null
    ? "Budget non renseigné"
    : `${new Intl.NumberFormat(
        "fr-FR",
      ).format(value)} FCFA`;

export default function ProviderDetailsPage() {
  const { id } =
    useParams<{
      id: string;
    }>();

  const [
    provider,
    setProvider,
  ] =
    useState<AdminProvider | null>(
      null,
    );

  const [
    error,
    setError,
  ] = useState("");

  const [
    successMessage,
    setSuccessMessage,
  ] = useState("");

  const [
    loading,
    setLoading,
  ] = useState(true);

  const [
    processing,
    setProcessing,
  ] = useState(false);

  const [
    page,
    setPage,
  ] = useState(1);

  const [
    pageSize,
    setPageSize,
  ] = useState(6);

  /*
   * ============================================================
   * DIALOGUE VALIDATION
   * ============================================================
   */

  const [
    showApproveDialog,
    setShowApproveDialog,
  ] = useState(false);

  const [
    approveDialogError,
    setApproveDialogError,
  ] = useState("");

  /*
   * ============================================================
   * GEMS
   * ============================================================
   */

  const [
    showGemHistory,
    setShowGemHistory,
  ] = useState(false);

  const [
    showGrantGems,
    setShowGrantGems,
  ] = useState(false);

  const [
    gemAmount,
    setGemAmount,
  ] = useState("1");

  const [
    gemReason,
    setGemReason,
  ] = useState("");

  const [
    grantingGems,
    setGrantingGems,
  ] = useState(false);

  const [
    grantGemError,
    setGrantGemError,
  ] = useState("");

  /*
   * ============================================================
   * CHARGEMENT
   * ============================================================
   */

  useEffect(() => {
    let cancelled =
      false;

    async function loadProvider() {
      try {
        setLoading(true);
        setError("");

        const result =
          await getAdminProvider(
            id,
          );

        if (!cancelled) {
          setProvider(
            result,
          );
        }
      } catch (
        value: unknown
      ) {
        if (!cancelled) {
          setError(
            value instanceof Error
              ? value.message
              : "Impossible de charger ce profil.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(
            false,
          );
        }
      }
    }

    if (id) {
      void loadProvider();
    }

    return () => {
      cancelled = true;
    };
  }, [id]);

  /*
   * ============================================================
   * DONNÉES
   * ============================================================
   */

  const missions =
    provider
      ?.assignedMissions ??
    [];

  const gemTransactions =
    provider
      ?.gemTransactions ??
    [];

  const totalPages =
    Math.max(
      1,
      Math.ceil(
        missions.length /
          pageSize,
      ),
    );

  const visibleMissions =
    useMemo(
      () =>
        missions.slice(
          (page - 1) *
            pageSize,

          page *
            pageSize,
        ),

      [
        missions,
        page,
        pageSize,
      ],
    );

  function changePageSize(
    value: number,
  ) {
    setPageSize(value);
    setPage(1);
  }

  /*
   * ============================================================
   * VALIDATION PRESTATAIRE
   * ============================================================
   */

  function openApproveDialog() {
    if (
      !provider ||
      processing
    ) {
      return;
    }

    setApproveDialogError(
      "",
    );

    setShowApproveDialog(
      true,
    );
  }

  function closeApproveDialog() {
    if (processing) {
      return;
    }

    setShowApproveDialog(
      false,
    );

    setApproveDialogError(
      "",
    );
  }

  async function handleApprove() {
    if (
      !provider ||
      processing
    ) {
      return;
    }

    try {
      setProcessing(
        true,
      );

      setApproveDialogError(
        "",
      );

      setError("");

      setSuccessMessage(
        "",
      );

      const updatedProvider =
        await approveAdminProvider(
          provider.id,
        );

      setProvider(
        updatedProvider,
      );

      setShowApproveDialog(
        false,
      );

      setSuccessMessage(
        `Le profil de ${provider.user.fullName} a été validé. 3 Gems de bienvenue ont été ajoutés lors de la première validation.`,
      );
    } catch (
      value: unknown
    ) {
      setApproveDialogError(
        value instanceof Error
          ? value.message
          : "Impossible de valider ce profil.",
      );
    } finally {
      setProcessing(
        false,
      );
    }
  }

  /*
   * ============================================================
   * REFUS
   * ============================================================
   */

  async function handleReject() {
    if (
      !provider ||
      processing
    ) {
      return;
    }

    const reason =
      window.prompt(
        "Indiquez le motif du refus :",
        provider.rejectionReason ??
          "",
      );

    if (
      reason === null
    ) {
      return;
    }

    const cleanReason =
      reason.trim();

    if (!cleanReason) {
      setSuccessMessage(
        "",
      );

      setError(
        "Le motif du refus est obligatoire.",
      );

      return;
    }

    try {
      setProcessing(
        true,
      );

      setError("");

      setSuccessMessage(
        "",
      );

      const updatedProvider =
        await rejectAdminProvider(
          provider.id,
          cleanReason,
        );

      setProvider(
        updatedProvider,
      );

      setSuccessMessage(
        `Le profil de ${provider.user.fullName} a été refusé.`,
      );
    } catch (
      value: unknown
    ) {
      setError(
        value instanceof Error
          ? value.message
          : "Impossible de refuser ce profil.",
      );
    } finally {
      setProcessing(
        false,
      );
    }
  }

  /*
   * ============================================================
   * OFFRIR DES GEMS
   * ============================================================
   */

  function openGrantGemsDialog() {
    setGemAmount("1");

    setGemReason("");

    setGrantGemError("");

    setShowGrantGems(
      true,
    );
  }

  function closeGrantGemsDialog() {
    if (
      grantingGems
    ) {
      return;
    }

    setShowGrantGems(
      false,
    );

    setGrantGemError(
      "",
    );
  }

  async function handleGrantGems() {
    if (
      !provider ||
      grantingGems
    ) {
      return;
    }

    const amount =
      Number(
        gemAmount,
      );

    if (
      !Number.isInteger(
        amount,
      ) ||
      amount <= 0
    ) {
      setGrantGemError(
        "Veuillez saisir un nombre de Gems supérieur à 0.",
      );

      return;
    }

    if (
      amount > 1000
    ) {
      setGrantGemError(
        "Vous ne pouvez pas offrir plus de 1000 Gems à la fois.",
      );

      return;
    }

    try {
      setGrantingGems(
        true,
      );

      setGrantGemError(
        "",
      );

      setError("");

      setSuccessMessage(
        "",
      );

      const updatedProvider =
        await grantAdminProviderGems(
          provider.id,
          amount,
          gemReason,
        );

      setProvider(
        updatedProvider,
      );

      setShowGrantGems(
        false,
      );

      setSuccessMessage(
        `${amount} Gem${
          amount > 1
            ? "s"
            : ""
        } ${
          amount > 1
            ? "ont été offertes"
            : "a été offerte"
        } à ${provider.user.fullName}.`,
      );
    } catch (
      value: unknown
    ) {
      setGrantGemError(
        value instanceof Error
          ? value.message
          : "Impossible d’offrir les Gems.",
      );
    } finally {
      setGrantingGems(
        false,
      );
    }
  }

  /*
   * ============================================================
   * RENDU
   * ============================================================
   */

  return (
    <AdminShell>
      <div className="provider-details-page">
        <Link
          href="/prestataires"
          className="provider-back-link"
        >
          <ArrowLeft
            size={18}
          />

          Retour aux prestataires
        </Link>

        {/* ==================================================== */}
        {/* ERREUR */}
        {/* ==================================================== */}

        {error && (
          <div className="provider-message provider-message--error">
            <AlertCircle
              size={20}
            />

            <div>
              <strong>
                Une erreur est survenue
              </strong>

              <p>
                {error}
              </p>
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* SUCCÈS */}
        {/* ==================================================== */}

        {successMessage && (
          <div className="provider-message provider-message--success">
            <CheckCircle2
              size={20}
            />

            <div>
              <strong>
                Opération effectuée
              </strong>

              <p>
                {
                  successMessage
                }
              </p>
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* CHARGEMENT */}
        {/* ==================================================== */}

        {loading ? (
          <div className="provider-loading">
            <LoaderCircle
              size={30}
              className="provider-loading__icon"
            />

            <p>
              Chargement du profil...
            </p>
          </div>
        ) : !provider ? (
          <div className="provider-empty">
            <AlertCircle
              size={32}
            />

            <h1>
              Profil indisponible
            </h1>

            <p>
              Ce profil prestataire est introuvable.
            </p>
          </div>
        ) : (
          <>
            {/* ================================================= */}
            {/* PROFIL */}
            {/* ================================================= */}

            <section className="provider-profile-card">
              <div className="provider-profile-card__header">
                <div className="provider-main-header">
                  <span
                    className={`provider-status provider-status--${provider.verificationStatus.toLowerCase()}`}
                  >
                    {STATUS_LABELS[
                      provider.verificationStatus
                    ] ??
                      provider.verificationStatus}
                  </span>

                  <div className="provider-name-row">
                    <h1>
                      {
                        provider.user
                          .fullName
                      }
                    </h1>

                    <button
                      type="button"
                      className={`provider-gem-badge ${
                        (provider.gemBalance ??
                          0) >
                        0
                          ? "provider-gem-badge--active"
                          : "provider-gem-badge--empty"
                      }`}
                      onClick={() =>
                        setShowGemHistory(
                          true,
                        )
                      }
                      title="Voir l'historique des Gems"
                    >
                      <Gem
                        size={16}
                      />

                      <strong>
                        {provider.gemBalance ??
                          0}
                      </strong>

                      <span>
                        Gem
                        {(provider.gemBalance ??
                          0) >
                        1
                          ? "s"
                          : ""}
                      </span>
                    </button>
                  </div>

                  <p>
                    {
                      provider.jobTitle
                    }{" "}
                    ·{" "}
                    {
                      provider.category
                    }
                  </p>
                </div>

                {/* ============================================= */}
                {/* ACTIONS VALIDATION */}
                {/* ============================================= */}

                {provider.verificationStatus ===
                  "PENDING" && (
                  <div className="provider-actions">
                    <button
                      type="button"
                      className="provider-actions__approve"
                      onClick={
                        openApproveDialog
                      }
                      disabled={
                        processing
                      }
                    >
                      <CheckCircle2
                        size={18}
                      />

                      Valider le profil
                    </button>

                    <button
                      type="button"
                      className="provider-actions__reject"
                      onClick={() =>
                        void handleReject()
                      }
                      disabled={
                        processing
                      }
                    >
                      <XCircle
                        size={18}
                      />

                      Refuser le profil
                    </button>
                  </div>
                )}
              </div>

              {/* =============================================== */}
              {/* MOTIF REFUS */}
              {/* =============================================== */}

              {provider.verificationStatus ===
                "REJECTED" &&
                provider.rejectionReason && (
                  <div className="provider-rejection">
                    <AlertCircle
                      size={20}
                    />

                    <div>
                      <strong>
                        Motif du refus
                      </strong>

                      <p>
                        {
                          provider.rejectionReason
                        }
                      </p>
                    </div>
                  </div>
                )}

              {/* =============================================== */}
              {/* INFORMATIONS */}
              {/* =============================================== */}

              <div className="provider-information-grid">
                <article className="provider-information-card">
                  <Mail
                    size={20}
                  />

                  <div>
                    <span>
                      E-mail
                    </span>

                    <strong>
                      {
                        provider.user
                          .email
                      }
                    </strong>
                  </div>
                </article>

                <article className="provider-information-card">
                  <Phone
                    size={20}
                  />

                  <div>
                    <span>
                      Téléphone
                    </span>

                    <strong>
                      {provider.user
                        .phone ||
                        "Non renseigné"}
                    </strong>
                  </div>
                </article>

                <article className="provider-information-card">
                  <MapPin
                    size={20}
                  />

                  <div>
                    <span>
                      Localisation
                    </span>

                    <strong>
                      {
                        provider.city
                      }

                      {provider.district
                        ? `, ${provider.district}`
                        : ""}
                    </strong>
                  </div>
                </article>

                <article className="provider-information-card">
                  <BriefcaseBusiness
                    size={20}
                  />

                  <div>
                    <span>
                      Expérience
                    </span>

                    <strong>
                      {provider.experience ===
                      null
                        ? "Non renseignée"
                        : `${provider.experience} an${
                            provider.experience >
                            1
                              ? "s"
                              : ""
                          }`}
                    </strong>
                  </div>
                </article>

                <article className="provider-information-card">
                  <Star
                    size={20}
                  />

                  <div>
                    <span>
                      Note
                    </span>

                    <strong>
                      {provider.rating.toFixed(
                        1,
                      )}{" "}
                      / 5
                    </strong>
                  </div>
                </article>

                <article className="provider-information-card">
                  <UserRound
                    size={20}
                  />

                  <div>
                    <span>
                      Inscription
                    </span>

                    <strong>
                      {formatDate(
                        provider.createdAt,
                      )}
                    </strong>
                  </div>
                </article>
              </div>

              {provider.description && (
                <div className="provider-description">
                  <span>
                    Présentation
                  </span>

                  <p>
                    {
                      provider.description
                    }
                  </p>
                </div>
              )}
            </section>

            {/* ================================================= */}
            {/* MISSIONS */}
            {/* ================================================= */}

            <section className="activity-section">
              <div className="activity-heading">
                <div>
                  <span>
                    Historique du prestataire
                  </span>

                  <h2>
                    Missions effectuées (
                    {
                      missions.length
                    }
                    )
                  </h2>
                </div>

                <label>
                  Afficher

                  <select
                    value={
                      pageSize
                    }
                    onChange={(
                      event,
                    ) =>
                      changePageSize(
                        Number(
                          event.target
                            .value,
                        ),
                      )
                    }
                  >
                    {PAGE_SIZES.map(
                      (
                        size,
                      ) => (
                        <option
                          key={
                            size
                          }
                          value={
                            size
                          }
                        >
                          {
                            size
                          }
                        </option>
                      ),
                    )}
                  </select>
                </label>
              </div>

              {visibleMissions.length ===
              0 ? (
                <div className="activity-empty">
                  <BriefcaseBusiness
                    size={28}
                  />

                  <p>
                    Ce prestataire n’a encore terminé aucune mission.
                  </p>
                </div>
              ) : (
                <div className="activity-list">
                  {visibleMissions.map(
                    (
                      mission,
                    ) => (
                      <article
                        className="activity-card"
                        key={
                          mission.id
                        }
                      >
                        <div className="activity-card__top">
                          <div>
                            <span className="mission-status mission-status--completed">
                              Terminée
                            </span>

                            <h3>
                              {
                                mission.title
                              }
                            </h3>
                          </div>

                          <time>
                            Terminée le{" "}
                            {formatDate(
                              mission.updatedAt,
                            )}
                          </time>
                        </div>

                        <p>
                          {
                            mission.description
                          }
                        </p>

                        <div className="activity-card__meta">
                          <span>
                            <UserRound
                              size={15}
                            />

                            Client :{" "}
                            {
                              mission.client
                                .fullName
                            }
                          </span>

                          <span>
                            <MapPin
                              size={15}
                            />

                            {
                              mission.city
                            }

                            {mission.district
                              ? `, ${mission.district}`
                              : ""}
                          </span>

                          <span>
                            <Wallet
                              size={15}
                            />

                            {formatBudget(
                              mission.budget,
                            )}
                          </span>
                        </div>
                      </article>
                    ),
                  )}
                </div>
              )}

              {missions.length >
                0 && (
                <div className="activity-pagination">
                  <span>
                    Page {page} sur{" "}
                    {
                      totalPages
                    }
                  </span>

                  <div>
                    <button
                      type="button"
                      disabled={
                        page ===
                        1
                      }
                      onClick={() =>
                        setPage(
                          (
                            current,
                          ) =>
                            current -
                            1,
                        )
                      }
                    >
                      <ChevronLeft
                        size={17}
                      />

                      Précédente
                    </button>

                    <button
                      type="button"
                      disabled={
                        page ===
                        totalPages
                      }
                      onClick={() =>
                        setPage(
                          (
                            current,
                          ) =>
                            current +
                            1,
                        )
                      }
                    >
                      Suivante

                      <ChevronRight
                        size={17}
                      />
                    </button>
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {/* ====================================================== */}
      {/* BOÎTE DE DIALOGUE : VALIDER LE PRESTATAIRE */}
      {/* ====================================================== */}

      {provider &&
        showApproveDialog && (
          <div className="approve-dialog-overlay">
            <button
              type="button"
              className="approve-dialog-backdrop"
              aria-label="Fermer la boîte de validation"
              onClick={
                closeApproveDialog
              }
              disabled={
                processing
              }
            />

            <div
              className="approve-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="approve-dialog-title"
            >
              {/* HEADER */}

              <div className="approve-dialog__header">
                <div className="approve-dialog__icon">
                  <CheckCircle2
                    size={24}
                  />
                </div>

                <div className="approve-dialog__title-box">
                  <h2
                    id="approve-dialog-title"
                  >
                    Valider ce prestataire ?
                  </h2>

                  <p>
                    {
                      provider.user
                        .fullName
                    }
                  </p>
                </div>

                <button
                  type="button"
                  className="approve-dialog__close"
                  onClick={
                    closeApproveDialog
                  }
                  disabled={
                    processing
                  }
                  aria-label="Fermer"
                >
                  <X
                    size={19}
                  />
                </button>
              </div>

              {/* CONTENU */}

              <div className="approve-dialog__content">
                <p className="approve-dialog__text">
                  Vous êtes sur le point de valider le profil
                  professionnel de{" "}
                  <strong>
                    {
                      provider.user
                        .fullName
                    }
                  </strong>
                  .
                </p>

                <p className="approve-dialog__text approve-dialog__text--secondary">
                  Après validation, son profil pourra être visible
                  dans les recherches des clients tant qu’il possède
                  au moins 1 Gem.
                </p>

                {/* BONUS */}

                <div className="approve-dialog__bonus">
                  <div className="approve-dialog__bonus-icon">
                    <Gift
                      size={20}
                    />
                  </div>

                  <div>
                    <strong>
                      3 Gems de bienvenue
                    </strong>

                    <span>
                      Lors de sa première validation, le prestataire
                      recevra automatiquement 3 Gems gratuits pour
                      commencer à être visible sur DAYKARA.
                    </span>
                  </div>
                </div>

                {/* INFOS */}

                <div className="approve-dialog__provider">
                  <div>
                    <span>
                      Métier
                    </span>

                    <strong>
                      {
                        provider.jobTitle
                      }
                    </strong>
                  </div>

                  <div>
                    <span>
                      Catégorie
                    </span>

                    <strong>
                      {
                        provider.category
                      }
                    </strong>
                  </div>

                  <div>
                    <span>
                      Ville
                    </span>

                    <strong>
                      {
                        provider.city
                      }
                    </strong>
                  </div>
                </div>

                {/* ERREUR */}

                {approveDialogError && (
                  <div className="approve-dialog__error">
                    <AlertCircle
                      size={17}
                    />

                    <span>
                      {
                        approveDialogError
                      }
                    </span>
                  </div>
                )}
              </div>

              {/* FOOTER */}

              <div className="approve-dialog__footer">
                <button
                  type="button"
                  className="approve-dialog__cancel"
                  onClick={
                    closeApproveDialog
                  }
                  disabled={
                    processing
                  }
                >
                  Annuler
                </button>

                <button
                  type="button"
                  className="approve-dialog__confirm"
                  onClick={() =>
                    void handleApprove()
                  }
                  disabled={
                    processing
                  }
                >
                  {processing ? (
                    <>
                      <LoaderCircle
                        size={17}
                        className="provider-loading__icon"
                      />

                      Validation...
                    </>
                  ) : (
                    <>
                      <CheckCircle2
                        size={17}
                      />

                      Valider le profil
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

      {/* ====================================================== */}
      {/* HISTORIQUE GEMS */}
      {/* ====================================================== */}

      {provider &&
        showGemHistory && (
          <div className="gem-dialog-overlay">
            <button
              type="button"
              className="gem-dialog-backdrop"
              aria-label="Fermer l'historique des Gems"
              onClick={() =>
                setShowGemHistory(
                  false,
                )
              }
            />

            <div className="gem-dialog">
              <div className="gem-dialog__header">
                <div>
                  <span className="gem-dialog__eyebrow">
                    Portefeuille Gems
                  </span>

                  <h2>
                    Historique des Gems
                  </h2>

                  <p>
                    {
                      provider.user
                        .fullName
                    }
                  </p>
                </div>

                <button
                  type="button"
                  className="gem-dialog__close"
                  onClick={() =>
                    setShowGemHistory(
                      false,
                    )
                  }
                >
                  <X
                    size={20}
                  />
                </button>
              </div>

              <div className="gem-dialog__balance">
                <div className="gem-dialog__balance-icon">
                  <Gem
                    size={27}
                  />
                </div>

                <div className="gem-dialog__balance-content">
                  <span>
                    Solde actuel
                  </span>

                  <strong>
                    {provider.gemBalance ??
                      0}{" "}
                    Gem
                    {(provider.gemBalance ??
                      0) >
                    1
                      ? "s"
                      : ""}
                  </strong>
                </div>

                <button
                  type="button"
                  className="gem-grant-button"
                  onClick={
                    openGrantGemsDialog
                  }
                >
                  <Gift
                    size={15}
                  />

                  Offrir des Gems
                </button>
              </div>

              <div className="gem-dialog__history">
                <div className="gem-dialog__history-title">
                  <div>
                    <span>
                      Historique
                    </span>

                    <strong>
                      {
                        gemTransactions.length
                      }{" "}
                      mouvement
                      {gemTransactions.length >
                      1
                        ? "s"
                        : ""}
                    </strong>
                  </div>
                </div>

                {gemTransactions.length ===
                0 ? (
                  <div className="gem-history-empty">
                    <div className="gem-history-empty__icon">
                      <Gem
                        size={28}
                      />
                    </div>

                    <strong>
                      Aucun mouvement
                    </strong>

                    <p>
                      Ce prestataire n’a encore aucune transaction
                      Gem.
                    </p>
                  </div>
                ) : (
                  <div className="gem-history-list">
                    {gemTransactions.map(
                      (
                        transaction,
                      ) => {
                        const isPositive =
                          transaction.amount >
                          0;

                        const amount =
                          Math.abs(
                            transaction.amount,
                          );

                        return (
                          <article
                            key={
                              transaction.id
                            }
                            className="gem-history-item"
                          >
                            <div
                              className={`gem-history-item__icon ${
                                isPositive
                                  ? "gem-history-item__icon--positive"
                                  : "gem-history-item__icon--negative"
                              }`}
                            >
                              <Gem
                                size={17}
                              />
                            </div>

                            <div className="gem-history-item__content">
                              <div className="gem-history-item__top">
                                <div className="gem-history-item__details">
                                  <strong>
                                    {GEM_TYPE_LABELS[
                                      transaction.type
                                    ] ??
                                      transaction.type}
                                  </strong>

                                  <p>
                                    {transaction.description ||
                                      "Transaction Gem"}
                                  </p>
                                </div>

                                <span
                                  className={`gem-history-item__amount ${
                                    isPositive
                                      ? "gem-history-item__amount--positive"
                                      : "gem-history-item__amount--negative"
                                  }`}
                                >
                                  {isPositive
                                    ? "+"
                                    : "-"}
                                  {
                                    amount
                                  }{" "}
                                  Gem
                                  {amount >
                                  1
                                    ? "s"
                                    : ""}
                                </span>
                              </div>

                              <time>
                                {formatDateTime(
                                  transaction.createdAt,
                                )}
                              </time>
                            </div>
                          </article>
                        );
                      },
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

      {/* ====================================================== */}
      {/* OFFRIR DES GEMS */}
      {/* ====================================================== */}

      {provider &&
        showGrantGems && (
          <div className="gem-grant-dialog-overlay">
            <button
              type="button"
              className="gem-grant-dialog-backdrop"
              aria-label="Fermer"
              onClick={
                closeGrantGemsDialog
              }
            />

            <div className="gem-grant-dialog">
              <div className="gem-grant-dialog__header">
                <div className="gem-grant-dialog__icon">
                  <Gift
                    size={22}
                  />
                </div>

                <div className="gem-grant-dialog__title-box">
                  <h2>
                    Offrir des Gems
                  </h2>

                  <p>
                    {
                      provider.user
                        .fullName
                    }
                  </p>
                </div>

                <button
                  type="button"
                  className="gem-grant-dialog__close"
                  onClick={
                    closeGrantGemsDialog
                  }
                  disabled={
                    grantingGems
                  }
                >
                  <X
                    size={19}
                  />
                </button>
              </div>

              <div className="gem-grant-current-balance">
                <Gem
                  size={18}
                />

                <span>
                  Solde actuel :
                </span>

                <strong>
                  {provider.gemBalance ??
                    0}{" "}
                  Gem
                  {(provider.gemBalance ??
                    0) >
                  1
                    ? "s"
                    : ""}
                </strong>
              </div>

              <div className="gem-grant-form">
                <label className="gem-grant-field">
                  <span>
                    Nombre de Gems
                  </span>

                  <input
                    type="number"
                    min={1}
                    max={1000}
                    step={1}
                    value={
                      gemAmount
                    }
                    onChange={(
                      event,
                    ) =>
                      setGemAmount(
                        event.target
                          .value,
                      )
                    }
                    disabled={
                      grantingGems
                    }
                    placeholder="Ex. 5"
                  />
                </label>

                <label className="gem-grant-field">
                  <span>
                    Motif
                  </span>

                  <textarea
                    value={
                      gemReason
                    }
                    onChange={(
                      event,
                    ) =>
                      setGemReason(
                        event.target
                          .value,
                      )
                    }
                    disabled={
                      grantingGems
                    }
                    rows={4}
                    placeholder="Ex. Bonus exceptionnel, geste commercial..."
                  />
                </label>

                {grantGemError && (
                  <div className="gem-grant-error">
                    <AlertCircle
                      size={17}
                    />

                    <span>
                      {
                        grantGemError
                      }
                    </span>
                  </div>
                )}
              </div>

              <div className="gem-grant-dialog__footer">
                <button
                  type="button"
                  className="gem-grant-cancel-button"
                  onClick={
                    closeGrantGemsDialog
                  }
                  disabled={
                    grantingGems
                  }
                >
                  Annuler
                </button>

                <button
                  type="button"
                  className="gem-grant-submit-button"
                  onClick={() =>
                    void handleGrantGems()
                  }
                  disabled={
                    grantingGems
                  }
                >
                  {grantingGems ? (
                    <>
                      <LoaderCircle
                        size={17}
                        className="provider-loading__icon"
                      />

                      Envoi...
                    </>
                  ) : (
                    <>
                      <Gift
                        size={17}
                      />

                      Offrir les Gems
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
    </AdminShell>
  );
}