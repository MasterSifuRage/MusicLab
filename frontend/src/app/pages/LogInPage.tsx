import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Loader2, Music, Shield } from "lucide-react";
import { toast } from "sonner";
import { MusicLabBrand } from "../components/MusicLabLogo";
import { ThemeToggle } from "../components/ThemeToggle";
import { AuthLabel, PasswordField, SocialContinue, authFieldClass } from "../components/AuthFields";
import { useAuthStore } from "../../store/authStore";
import { useLocaleStore } from "../../store/localeStore";
import { t, tf } from "../../lib/i18n";
import { AUTH_NOTICE_KEY } from "../../lib/api";

const wordmark = "text-[22px] font-semibold tracking-normal text-ml-fg-strong normal-case";

export function LogInPage() {
  const navigate = useNavigate();
  const login = useAuthStore((s) => s.login);
  const loginAs = useAuthStore((s) => s.loginAs);
  const locale = useLocaleStore((s) => s.locale);

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(() => sessionStorage.getItem(AUTH_NOTICE_KEY));
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    sessionStorage.removeItem(AUTH_NOTICE_KEY);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!identifier.trim()) {
      setError(t(locale, "auth.errorIdentifier"));
      return;
    }
    setLoading(true);
    try {
      const user = await login(identifier, password);
      toast.success(tf(locale, "auth.welcomeBack", { name: user.username }));
      navigate(user.role === "admin" ? "/admin" : "/dashboard");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async (role: "creator" | "admin") => {
    setLoading(true);
    try {
      const user = await loginAs(role);
      toast.success(tf(locale, "auth.demoSignedIn", { role }));
      navigate(user.role === "admin" ? "/admin" : "/dashboard");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t(locale, "auth.signInFailed"));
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

      <div className="relative z-10 flex flex-col items-center px-4 pb-12 pt-4">
        <div className="w-full max-w-[420px] rounded-2xl border border-ml-line bg-ml-surface px-7 py-6 text-ml-fg-strong shadow-ml-pop sm:px-8">
          <Link to="/" className="mb-6 flex justify-center">
            <MusicLabBrand logoSize={30} titleClassName={wordmark} />
          </Link>

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <AuthLabel htmlFor="emailOrUsername">{t(locale, "auth.emailOrUsername")}</AuthLabel>
              <input
                type="text"
                id="emailOrUsername"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                autoComplete="username"
                placeholder={t(locale, "auth.emailOrUsername")}
                className={authFieldClass}
              />
            </div>

            <div>
              <AuthLabel htmlFor="password">{t(locale, "auth.password")}</AuthLabel>
              <PasswordField
                id="password"
                value={password}
                onChange={setPassword}
                autoComplete="current-password"
                placeholder={t(locale, "auth.password")}
              />
            </div>

            {error && <p className="text-[13px] text-ml-danger-text">{error}</p>}

            <div className="flex justify-end">
              <Link to="/forgot-password" className="text-[13px] text-ml-accent-text hover:underline">
                {t(locale, "auth.forgotPassword")}
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ml-fg-strong text-[14px] font-medium text-ml-surface hover:opacity-90 disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {t(locale, "auth.login")}
            </button>
          </form>

          <SocialContinue providers={["Google", "Facebook"]} />

          <p className="mt-6 text-center text-[13px] text-ml-fg-muted">
            {t(locale, "auth.noAccount")}{" "}
            <Link to="/signup" className="text-ml-accent-text hover:underline">
              {t(locale, "auth.signup")}
            </Link>
          </p>
        </div>

        <div className="mt-6 w-full max-w-[420px]">
          <p className="mb-3 text-center text-[12px] text-white/80">{t(locale, "auth.demoAccounts")}</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleDemo("creator")}
              disabled={loading}
              className="flex h-10 items-center justify-center gap-2 rounded-full bg-white/10 text-[13px] text-white hover:bg-white/15 disabled:opacity-60"
            >
              <Music className="h-4 w-4" />
              {t(locale, "auth.loginCreator")}
            </button>
            <button
              type="button"
              onClick={() => handleDemo("admin")}
              disabled={loading}
              className="flex h-10 items-center justify-center gap-2 rounded-full bg-white/10 text-[13px] text-white hover:bg-white/15 disabled:opacity-60"
            >
              <Shield className="h-4 w-4" />
              {t(locale, "auth.loginAdmin")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
