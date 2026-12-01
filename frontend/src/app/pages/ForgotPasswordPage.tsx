import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { MusicLabBrand } from "../components/MusicLabLogo";
import { ThemeToggle } from "../components/ThemeToggle";
import { AuthLabel, PasswordField, authFieldClass } from "../components/AuthFields";
import { useLocaleStore } from "../../store/localeStore";
import { t } from "../../lib/i18n";
import { authService } from "../../services/auth";

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const locale = useLocaleStore((s) => s.locale);

  const [step, setStep] = useState<"email" | "password">("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const checkEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const value = email.trim();
    if (!value) {
      setError(t(locale, "forgot.errEmail"));
      return;
    }
    if (!value.includes("@")) {
      setError(t(locale, "forgot.errEmailFormat"));
      return;
    }
    setLoading(true);
    try {
      await authService.resetPassword(value);
      setEmail(value);
      setStep("password");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t(locale, "forgot.errEmail"));
    } finally {
      setLoading(false);
    }
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 4) {
      setError(t(locale, "signup.errPassword"));
      return;
    }
    if (password !== confirm) {
      setError(t(locale, "forgot.mismatch"));
      return;
    }
    setLoading(true);
    try {
      await authService.resetPassword(email, password);
      toast.success(t(locale, "forgot.done"));
      navigate("/login");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t(locale, "signup.failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-ml-canvas font-sans">
      <img
        src="/marketing/login.jpg"
        alt={t(locale, "auth.loginPhotoAlt")}
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-black/50" />

      <header className="sticky top-0 z-20 flex h-16 items-center justify-between bg-gradient-to-b from-black/70 to-transparent px-5 md:px-10">
        <Link to="/" className="min-w-0">
          <MusicLabBrand logoSize={28} titleClassName="text-[17px] font-semibold tracking-normal text-white normal-case" />
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2">
          <ThemeToggle onPhoto />
          <Link to="/login" className="px-3 py-2 text-sm text-white hover:text-white/80">
            {t(locale, "landing.login")}
          </Link>
          <Link to="/signup" className="rounded-full bg-white px-4 py-2 text-sm font-medium text-[#111318]">
            {t(locale, "landing.signup")}
          </Link>
        </nav>
      </header>

      <div className="relative z-10 flex justify-center px-4 pb-12 pt-8">
        <div className="w-full max-w-[420px] rounded-2xl border border-ml-line bg-ml-surface px-7 py-8 text-ml-fg-strong shadow-ml-pop sm:px-8">
          <h1 className="text-center text-[22px] font-semibold tracking-tight">{t(locale, "forgot.title")}</h1>
          <p className="mx-auto mt-2 max-w-[320px] text-center text-[13px] leading-relaxed text-ml-fg-muted">
            {t(locale, "forgot.desc")}
          </p>

          {step === "email" ? (
            <form className="mt-6 space-y-4" onSubmit={checkEmail}>
              <div>
                <AuthLabel htmlFor="resetEmail">{t(locale, "forgot.email")}</AuthLabel>
                <input
                  id="resetEmail"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  placeholder={t(locale, "forgot.emailPlaceholder")}
                  className={authFieldClass}
                />
              </div>
              {error && <p className="text-[13px] text-ml-danger-text">{error}</p>}
              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ml-fg-strong text-[14px] font-medium text-ml-surface hover:opacity-90 disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {t(locale, "forgot.continue")}
              </button>
            </form>
          ) : (
            <form className="mt-6 space-y-4" onSubmit={savePassword}>
              <p className="text-center text-[13px] text-ml-fg">{email}</p>
              <div>
                <AuthLabel htmlFor="newPassword">{t(locale, "forgot.newPassword")}</AuthLabel>
                <PasswordField
                  id="newPassword"
                  value={password}
                  onChange={setPassword}
                  autoComplete="new-password"
                  placeholder={t(locale, "signup.passwordHint")}
                />
              </div>
              <div>
                <AuthLabel htmlFor="confirmPassword">{t(locale, "forgot.confirm")}</AuthLabel>
                <PasswordField
                  id="confirmPassword"
                  value={confirm}
                  onChange={setConfirm}
                  autoComplete="new-password"
                  placeholder={t(locale, "forgot.confirm")}
                />
              </div>
              {error && <p className="text-[13px] text-ml-danger-text">{error}</p>}
              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ml-fg-strong text-[14px] font-medium text-ml-surface hover:opacity-90 disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {t(locale, "forgot.save")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  setPassword("");
                  setConfirm("");
                  setError(null);
                }}
                className="w-full text-center text-[13px] text-ml-fg-muted hover:text-ml-fg"
              >
                {t(locale, "forgot.changeEmail")}
              </button>
            </form>
          )}

          <p className="mt-5 text-center text-[13px]">
            <Link to="/login" className="text-ml-fg hover:underline">
              {t(locale, "forgot.back")}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
