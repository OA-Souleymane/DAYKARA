"use client";

import { useEffect, useState } from "react";
import {
  Mail,
  Server,
  Send,
  History,
  Save,
  LoaderCircle,
} from "lucide-react";

import AdminShell from "../../../components/AdminShell";
import { apiRequest } from "../../../services/api";

type Config = {
  enabled: boolean;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  from: string;
  configured: boolean;
  consoleAllowed: boolean;
};

type Log = {
  id: string;
  recipient: string;
  type: string;
  status: string;
  createdAt: string;
};

const base = "/admin/mail";

const inputClass =
  "mt-2 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#FF7800] focus:ring-2 focus:ring-orange-100";

export default function MailPage() {
  const [c, setC] = useState<Config | null>(null);
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isError, setIsError] = useState(false);
  const [logs, setLogs] = useState<Log[]>([]);

  // =====================================================
  // CHARGEMENT DES DONNÉES
  // =====================================================

  async function load() {
    setC(
      await apiRequest<Config>(base, {
        authenticated: true,
      })
    );

    setLogs(
      await apiRequest<Log[]>(base + "/logs", {
        authenticated: true,
      })
    );
  }

  useEffect(() => {
    void load()
      .catch((e) => {
        setIsError(true);
        setMessage(
          e instanceof Error ? e.message : "Erreur de chargement"
        );
      })
      .finally(() => setLoading(false));
  }, []);

  // =====================================================
  // EXÉCUTION DES ACTIONS
  // =====================================================

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    setIsError(false);

    try {
      await fn();
    } catch (e) {
      setIsError(true);
      setMessage(
        e instanceof Error ? e.message : "Une erreur est survenue"
      );
    } finally {
      setBusy(false);
    }
  }

  // =====================================================
  // ENREGISTREMENT SMTP
  // =====================================================

  async function saveConfig() {
    if (!c) return;

    await run(async () => {
      const { configured, consoleAllowed, ...fields } = c;

      void configured;
      void consoleAllowed;

      const result = await apiRequest<Config>(base, {
        authenticated: true,
        method: "PATCH",
        body: JSON.stringify({
          ...fields,
          ...(password ? { password } : {}),
        }),
      });

      setC(result);
      setPassword("");
      setMessage("Configuration enregistrée avec succès.");
    });
  }

  // =====================================================
  // EMAIL DE TEST
  // =====================================================

  async function sendTest() {
    await run(async () => {
      await apiRequest(base + "/test", {
        authenticated: true,
        method: "POST",
        body: JSON.stringify({
          email: email.trim(),
        }),
      });

      setMessage("Email transmis au serveur SMTP.");

      setLogs(
        await apiRequest<Log[]>(base + "/logs", {
          authenticated: true,
        })
      );
    });
  }

  // =====================================================
  // INTERFACE
  // =====================================================

  return (
    <AdminShell
      title="Messagerie"
      description="Configuration SMTP et gestion des emails"
    >
      <div className="space-y-5">

        {/* MESSAGE DE RETOUR */}

        {message && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-sm ${
              isError
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-green-200 bg-green-50 text-green-700"
            }`}
          >
            {message}
          </div>
        )}

        {/* CHARGEMENT */}

        {loading ? (
          <div className="flex items-center justify-center gap-3 rounded-xl border bg-white p-10 text-slate-500">
            <LoaderCircle
              size={22}
              className="animate-spin text-[#FF7800]"
            />

            Chargement de la configuration...
          </div>
        ) : (
          <>
            {c && (
              <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-3">

                {/* CONFIGURATION SMTP */}

                <form
                  className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 xl:col-span-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void saveConfig();
                  }}
                >
                  <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                    <div className="rounded-xl bg-orange-50 p-3 text-[#FF7800]">
                      <Server size={22} />
                    </div>

                    <div>
                      <h2 className="font-bold text-slate-900">
                        Configuration SMTP
                      </h2>

                      <p className="text-sm text-slate-500">
                        Paramètres du serveur de messagerie
                      </p>
                    </div>
                  </div>

                  {/* ACTIVATION */}

                  <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-800">
                        Activer les emails
                      </h3>

                      <p className="mt-1 text-xs text-slate-500">
                        Autoriser les envois via le serveur SMTP
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-label="Activer les emails"
                      aria-checked={c.enabled}
                      disabled={busy}
                      onClick={() =>
                        setC({
                          ...c,
                          enabled: !c.enabled,
                        })
                      }
                      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                        c.enabled
                          ? "bg-[#FF7800]"
                          : "bg-slate-300"
                      }`}
                    >
                      <span
                        className={`absolute left-1 top-1 h-4 w-4 rounded-full bg-white transition-transform ${
                          c.enabled
                            ? "translate-x-5"
                            : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>

                  {/* SERVEUR ET PORT */}

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <label className="text-sm font-medium text-slate-700 md:col-span-2">
                      Serveur SMTP

                      <input
                        className={inputClass}
                        placeholder="smtp.example.com"
                        value={c.host}
                        required={c.enabled}
                        onChange={(e) =>
                          setC({
                            ...c,
                            host: e.target.value,
                          })
                        }
                      />
                    </label>

                    <label className="text-sm font-medium text-slate-700">
                      Port SMTP

                      <input
                        type="number"
                        min={1}
                        max={65535}
                        required={c.enabled}
                        className={inputClass}
                        value={c.port}
                        onChange={(e) =>
                          setC({
                            ...c,
                            port: Number(e.target.value),
                          })
                        }
                      />
                    </label>
                  </div>

                  {/* IDENTIFIANT */}

                  <label className="block text-sm font-medium text-slate-700">
                    Identifiant SMTP

                    <input
                      className={inputClass}
                      placeholder="contact@example.com"
                      value={c.user}
                      onChange={(e) =>
                        setC({
                          ...c,
                          user: e.target.value,
                        })
                      }
                    />
                  </label>

                  {/* MOT DE PASSE */}

                  <label className="block text-sm font-medium text-slate-700">
                    Mot de passe SMTP

                    <input
                      type="password"
                      autoComplete="new-password"
                      className={inputClass}
                      placeholder={
                        c.configured
                          ? "Mot de passe déjà enregistré"
                          : "Saisir le mot de passe SMTP"
                      }
                      value={password}
                      onChange={(e) =>
                        setPassword(e.target.value)
                      }
                    />

                    <span className="mt-1 block text-xs text-slate-400">
                      Laissez vide pour conserver le mot de passe actuel.
                    </span>
                  </label>

                  {/* EXPÉDITEUR */}

                  <label className="block text-sm font-medium text-slate-700">
                    Email expéditeur

                    <input
                      type="text"
                      className={inputClass}
                      placeholder="DAYKARA <contact@example.com>"
                      value={c.from}
                      required={c.enabled}
                      onChange={(e) =>
                        setC({
                          ...c,
                          from: e.target.value,
                        })
                      }
                    />
                  </label>

                  {/* SÉCURITÉ */}

                  <label className="block text-sm font-medium text-slate-700">
                    Sécurité de la connexion

                    <select
                      className={inputClass}
                      value={c.secure ? "tls" : "starttls"}
                      onChange={(e) =>
                        setC({
                          ...c,
                          secure: e.target.value === "tls",
                        })
                      }
                    >
                      <option value="starttls">
                        STARTTLS (généralement port 587)
                      </option>

                      <option value="tls">
                        TLS direct (généralement port 465)
                      </option>
                    </select>
                  </label>

                  {/* ENREGISTRER */}

                  <div className="flex justify-end border-t border-slate-100 pt-4">
                    <button
                      type="submit"
                      disabled={busy}
                      className="flex items-center justify-center gap-2 rounded-lg bg-[#FF7800] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:opacity-50"
                    >
                      {busy ? (
                        <LoaderCircle
                          size={17}
                          className="animate-spin"
                        />
                      ) : (
                        <Save size={17} />
                      )}

                      Enregistrer
                    </button>
                  </div>
                </form>

                {/* COLONNE LATÉRALE */}

                <div className="space-y-5">

                  {/* ÉTAT DE LA MESSAGERIE */}

                  <section className="rounded-xl border border-slate-200 bg-white p-5">
                    <div className="mb-4 flex items-center gap-2">
                      <Mail
                        size={20}
                        className="text-[#FF7800]"
                      />

                      <h2 className="font-bold text-slate-900">
                        État de la messagerie
                      </h2>
                    </div>

                    <div className="space-y-4 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">
                          Service SMTP
                        </span>

                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${
                            c.enabled
                              ? "bg-green-50 text-green-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {c.enabled ? "Activé" : "Désactivé"}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">
                          Configuration
                        </span>

                        <span className="font-medium">
                          {c.configured
                            ? "Enregistrée"
                            : "Non configurée"}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">
                          Mode sélectionné
                        </span>

                        <span className="font-medium">
                          {c.enabled
                            ? "SMTP"
                            : c.consoleAllowed
                              ? "Console (test)"
                              : "Désactivé"}
                        </span>
                      </div>
                    </div>
                  </section>

                  {/* EMAIL DE TEST */}

                  <form
                    className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void sendTest();
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <Send
                        size={20}
                        className="text-[#FF7800]"
                      />

                      <h2 className="font-bold text-slate-900">
                        Email de test
                      </h2>
                    </div>

                    <p className="text-sm text-slate-500">
                      Enregistrez votre configuration avant de tester
                      l'envoi d'un email.
                    </p>

                    <label className="block text-sm font-medium text-slate-700">
                      Email destinataire

                      <input
                        type="email"
                        required
                        className={inputClass}
                        placeholder="exemple@gmail.com"
                        value={email}
                        onChange={(e) =>
                          setEmail(e.target.value)
                        }
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={busy || !email.trim()}
                      className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#FF7800] px-4 py-2.5 text-sm font-semibold text-[#FF7800] hover:bg-orange-50 disabled:opacity-50"
                    >
                      <Send size={16} />

                      Envoyer un email de test
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* HISTORIQUE DES ENVOIS */}

            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center gap-3 border-b border-slate-100 p-5">
                <History
                  size={21}
                  className="text-[#FF7800]"
                />

                <div>
                  <h2 className="font-bold text-slate-900">
                    Historique des envois
                  </h2>

                  <p className="text-sm text-slate-500">
                    Suivi des emails envoyés par DAYKARA
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full whitespace-nowrap text-left text-sm">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-5 py-3 font-medium">
                        Destinataire
                      </th>

                      <th className="px-5 py-3 font-medium">
                        Type
                      </th>

                      <th className="px-5 py-3 font-medium">
                        Statut
                      </th>

                      <th className="px-5 py-3 font-medium">
                        Date d'envoi
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {logs.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="p-10 text-center text-slate-400"
                        >
                          Aucun envoi enregistré.
                        </td>
                      </tr>
                    ) : (
                      logs.map((l) => (
                        <tr
                          key={l.id}
                          className="border-t border-slate-100 hover:bg-slate-50"
                        >
                          <td className="px-5 py-4 font-medium text-slate-700">
                            {l.recipient}
                          </td>

                          <td className="px-5 py-4 text-slate-600">
                            {l.type}
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-medium ${
                                ["SENT", "SUCCESS"].includes(
                                  l.status.toUpperCase()
                                )
                                  ? "bg-green-50 text-green-700"
                                  : ["FAILED", "ERROR"].includes(
                                        l.status.toUpperCase()
                                      )
                                    ? "bg-red-50 text-red-700"
                                    : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {l.status}
                            </span>
                          </td>

                          <td className="px-5 py-4 text-slate-500">
                            {new Date(
                              l.createdAt
                            ).toLocaleString("fr-FR")}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </AdminShell>
  );
}