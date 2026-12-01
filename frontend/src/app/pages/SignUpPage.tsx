import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { MusicLabBrand } from "../components/MusicLabLogo";
import { ThemeToggle } from "../components/ThemeToggle";
import { AuthLabel, PasswordField, SocialContinue, authFieldClass } from "../components/AuthFields";
import { useAuthStore } from "../../store/authStore";
import { useLocaleStore } from "../../store/localeStore";
import { t, tf } from "../../lib/i18n";

const wordmark = "text-[17px] font-semibold tracking-normal text-white normal-case";
const cardClass =
  "w-full max-w-[420px] rounded-2xl border border-ml-line bg-ml-surface px-7 py-6 text-ml-fg-strong shadow-ml-pop sm:px-8";
const submitClass =
  "mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ml-fg-strong text-[14px] font-medium text-ml-surface hover:opacity-90 disabled:opacity-60";

export function SignUpPage() {
  const navigate = useNavigate();
  const signup = useAuthStore((s) => s.signup);
  const locale = useLocaleStore((s) => s.locale);

  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !username.trim() || !password) {
      setError(t(locale, "signup.errFill"));
      return;
    }
    if (password.length < 4) {
      setError(t(locale, "signup.errPassword"));
      return;
    }
    setLoading(true);
    try {
      const user = await signup(email, username, password);
      toast.success(tf(locale, "signup.welcome", { name: user.username }));
      navigate("/dashboard");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t(locale, "signup.failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-ml-canvas font-sans">
      <img
        src="/marketing/studio.jpg"
        alt={t(locale, "landing.studioAlt")}
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-black/45" />

      <header className="sticky top-0 z-20 flex h-16 items-center justify-between bg-gradient-to-b from-black/70 to-transparent px-5 md:px-10">
        <Link to="/" className="min-w-0">
          <MusicLabBrand logoSize={28} titleClassName={wordmark} />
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

      <div className="relative z-10 flex justify-center px-4 pb-12 pt-4">
        <div className={cardClass}>
          <h1 className="mb-5 text-center text-[22px] font-semibold tracking-tight">{t(locale, "signup.title")}</h1>

          <form className="space-y-3.5" onSubmit={handleSubmit}>
            <div>
              <AuthLabel htmlFor="username">{t(locale, "signup.username")}</AuthLabel>
              <input
                type="text"
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                placeholder={t(locale, "signup.username")}
                className={authFieldClass}
              />
            </div>

            <div>
              <AuthLabel htmlFor="email">{t(locale, "signup.email")}</AuthLabel>
              <input
                type="email"
                id="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder={t(locale, "signup.email")}
                className={authFieldClass}
              />
            </div>

            <div>
              <AuthLabel htmlFor="password">{t(locale, "signup.password")}</AuthLabel>
              <PasswordField
                id="password"
                value={password}
                onChange={setPassword}
                autoComplete="new-password"
                placeholder={t(locale, "signup.passwordHint")}
              />
            </div>

            {error && <p className="text-[13px] text-ml-danger-text">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className={submitClass}
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {t(locale, "signup.submit")}
            </button>
          </form>

          <SocialContinue providers={["Google", "Facebook"]} />

          <p className="mt-6 text-center text-[13px] text-ml-fg-muted">
            {t(locale, "signup.haveAccount")}{" "}
            <Link to="/login" className="text-ml-accent-text hover:underline">
              {t(locale, "signup.login")}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
