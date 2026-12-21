"use client";

import {
  ArrowLeft,
  BriefcaseBusiness,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
  Phone,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  FormEvent,
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  createFirstAdmin,
  getAdminSetupStatus,
  hasValidAdminSession,
  loginAdmin,
  resendAdminLoginOtp,
  verifyAdminLoginOtp,
} from "../../services/auth.service";

type Step = "setup" | "login" | "otp";

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Une erreur est survenue.";
}

export default function ConnexionPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("login");
  const [checkingSetup, setCheckingSetup] =
    useState(true);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] =
    useState("");
  const [otp, setOtp] = useState("");
  const [showPassword, setShowPassword] =
    useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const checkSetup = useCallback(async () => {
    try {
      setCheckingSetup(true);
      setError("");

      if (hasValidAdminSession()) {
        router.replace("/dashboard");
        return;
      }

      const status = await getAdminSetupStatus();
      setStep(status.setupRequired ? "setup" : "login");
    } catch (currentError) {
      setError(getErrorMessage(currentError));
      setStep("login");
    } finally {
      setCheckingSetup(false);
    }
  }, [router]);

  useEffect(() => {
    void checkSetup();
  }, [checkSetup]);

  async function handleSetup(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setError("");
    setMessage("");

    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();

    if (!cleanName || !cleanEmail || !password) {
      setError("Veuillez remplir tous les champs obligatoires.");
      return;
    }

    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }

    try {
      setLoading(true);
      await createFirstAdmin({
        fullName: cleanName,
        email: cleanEmail,
        ...(cleanPhone ? { phone: cleanPhone } : {}),
        password,
      });
      router.replace("/dashboard");
    } catch (currentError) {
      setError(getErrorMessage(currentError));
      await checkSetup();
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setError("");
    setMessage("");
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      setError("Veuillez renseigner votre email et votre mot de passe.");
      return;
    }

    try {
      setLoading(true);
      const response = await loginAdmin({
        email: cleanEmail,
        password,
      });
      setEmail(cleanEmail);
      setMessage(
        response.message ||
          "Un code de vérification vous a été envoyé.",
      );
      setStep("otp");
    } catch (currentError) {
      setError(getErrorMessage(currentError));
    } finally {
      setLoading(false);
    }
  }

  async function handleOtpVerification(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (otp.trim().length !== 6) {
      setError("Veuillez saisir le code de vérification à 6 chiffres.");
      return;
    }

    try {
      setLoading(true);
      await verifyAdminLoginOtp({ email, otp: otp.trim() });
      router.replace("/dashboard");
    } catch (currentError) {
      setError(getErrorMessage(currentError));
    } finally {
      setLoading(false);
    }
  }

  async function handleResendOtp() {
    setError("");
    setMessage("");

    try {
      setResending(true);
      const response = await resendAdminLoginOtp(email);
      setMessage(response.message || "Un nouveau code vous a été envoyé.");
    } catch (currentError) {
      setError(getErrorMessage(currentError));
    } finally {
      setResending(false);
    }
  }

  function returnToLogin() {
    setStep("login");
    setOtp("");
    setError("");
    setMessage("");
  }

  const isSetup = step === "setup";

  return (
    <main className="auth-page">
      <section className="auth-visual">
        <div className="auth-visual__overlay" />
        <div className="auth-brand">
          <div className="auth-brand__icon"><BriefcaseBusiness size={30} /></div>
          <div><span>DAYKARA</span><small>Administration</small></div>
        </div>
        <div className="auth-visual__content">
          <div className="auth-badge"><ShieldCheck size={17} />Espace sécurisé</div>
          <h1>{isSetup ? "Initialisez l’administration DAYKARA." : "Pilotez la qualité des services DAYKARA."}</h1>
          <p>{isSetup ? "Créez le compte propriétaire qui sécurisera et administrera la plateforme." : "Examinez les profils, validez les prestataires et veillez à la confiance de toute la communauté."}</p>
          <div className="auth-security">
            <LockKeyhole size={20} />
            <div><strong>{isSetup ? "Création unique" : "Connexion protégée"}</strong><span>{isSetup ? "Cette option disparaîtra dès la création du premier administrateur." : "Une vérification OTP est requise pour chaque connexion."}</span></div>
          </div>
        </div>
      </section>

      <section className="auth-form-section">
        <div className="auth-mobile-brand">
          <div className="auth-brand__icon"><BriefcaseBusiness size={25} /></div>
          <div><span>DAYKARA</span><small>Administration</small></div>
        </div>

        <div className="auth-card">
          {checkingSetup ? (
            <div className="auth-checking"><LoaderCircle className="spinner" size={30} /><span>Vérification de l’administration...</span></div>
          ) : (
            <>
              {step === "otp" && <button className="back-button" type="button" onClick={returnToLogin}><ArrowLeft size={18} />Modifier les identifiants</button>}
              <div className="auth-card__heading">
                <div className="auth-card__symbol">{isSetup ? <ShieldCheck size={25} /> : step === "otp" ? <Mail size={25} /> : <LockKeyhole size={25} />}</div>
                <h2>{isSetup ? "Créer le premier administrateur" : step === "login" ? "Connexion administrateur" : "Vérification du code"}</h2>
                <p>{isSetup ? "Ce compte aura les droits complets sur l’espace de gestion." : step === "login" ? "Accédez à votre espace de gestion sécurisé." : `Saisissez le code envoyé à ${email}.`}</p>
              </div>

              {error && <div className="form-alert form-alert--error" role="alert">{error}</div>}
              {message && <div className="form-alert form-alert--success" role="status">{message}</div>}

              {isSetup && (
                <form className="auth-form" onSubmit={handleSetup}>
                  <label htmlFor="fullName">Nom complet</label>
                  <div className="input-wrapper"><UserRound size={19} /><input id="fullName" type="text" autoComplete="name" placeholder="Administrateur DAYKARA" value={fullName} onChange={(event) => setFullName(event.target.value)} disabled={loading} /></div>
                  <label htmlFor="email">Adresse email</label>
                  <div className="input-wrapper"><Mail size={19} /><input id="email" type="email" autoComplete="email" placeholder="admin@ankabaara.com" value={email} onChange={(event) => setEmail(event.target.value)} disabled={loading} /></div>
                  <label htmlFor="phone">Téléphone <span className="optional-label">(facultatif)</span></label>
                  <div className="input-wrapper"><Phone size={19} /><input id="phone" type="tel" autoComplete="tel" placeholder="+223 70 00 00 00" value={phone} onChange={(event) => setPhone(event.target.value)} disabled={loading} /></div>
                  <label htmlFor="password">Mot de passe</label>
                  <PasswordInput id="password" value={password} autoComplete="new-password" show={showPassword} disabled={loading} onChange={setPassword} onToggle={() => setShowPassword((current) => !current)} />
                  <label htmlFor="confirmPassword">Confirmer le mot de passe</label>
                  <PasswordInput id="confirmPassword" value={confirmPassword} autoComplete="new-password" show={showPassword} disabled={loading} onChange={setConfirmPassword} onToggle={() => setShowPassword((current) => !current)} />
                  <button className="primary-button" type="submit" disabled={loading}>{loading ? <><LoaderCircle className="spinner" size={20} />Création...</> : "Créer et accéder au dashboard"}</button>
                </form>
              )}

              {step === "login" && (
                <form className="auth-form" onSubmit={handleLogin}>
                  <label htmlFor="email">Adresse email</label>
                  <div className="input-wrapper"><Mail size={19} /><input id="email" type="email" autoComplete="email" placeholder="admin@ankabaara.com" value={email} onChange={(event) => setEmail(event.target.value)} disabled={loading} /></div>
                  <label htmlFor="password">Mot de passe</label>
                  <PasswordInput id="password" value={password} autoComplete="current-password" show={showPassword} disabled={loading} onChange={setPassword} onToggle={() => setShowPassword((current) => !current)} />
                  <button className="primary-button" type="submit" disabled={loading}>{loading ? <><LoaderCircle className="spinner" size={20} />Connexion...</> : "Continuer"}</button>
                </form>
              )}

              {step === "otp" && (
                <form className="auth-form" onSubmit={handleOtpVerification}>
                  <label htmlFor="otp">Code de vérification</label>
                  <input id="otp" className="otp-input" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))} disabled={loading} autoFocus />
                  <button className="primary-button" type="submit" disabled={loading}>{loading ? <><LoaderCircle className="spinner" size={20} />Vérification...</> : "Vérifier et accéder"}</button>
                  <div className="resend-row"><span>Vous n’avez pas reçu le code ?</span><button type="button" onClick={handleResendOtp} disabled={resending}>{resending ? "Envoi..." : "Renvoyer le code"}</button></div>
                </form>
              )}

              <p className="auth-footer-text">Accès strictement réservé aux administrateurs autorisés.</p>
            </>
          )}
        </div>
      </section>
    </main>
  );
}

function PasswordInput({ id, value, autoComplete, show, disabled, onChange, onToggle }: { id: string; value: string; autoComplete: "new-password" | "current-password"; show: boolean; disabled: boolean; onChange: (value: string) => void; onToggle: () => void }) {
  return (
    <div className="input-wrapper">
      <LockKeyhole size={19} />
      <input id={id} type={show ? "text" : "password"} autoComplete={autoComplete} placeholder="8 caractères minimum" value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled} />
      <button type="button" className="password-toggle" onClick={onToggle} aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"}>{show ? <EyeOff size={19} /> : <Eye size={19} />}</button>
    </div>
  );
}
