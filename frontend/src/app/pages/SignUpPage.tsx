import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Loader2 } from "lucide-react";
import { MusicLabBrand } from "../components/MusicLabLogo";
import { toast } from "sonner";
import { useAuthStore } from "../../store/authStore";
import { useLocaleStore } from "../../store/localeStore";
import { t, tf } from "../../lib/i18n";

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
    } catch (err: any) {
      // Server / service errors are shown as received.
      setError(err?.message ?? t(locale, "signup.failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-ml-canvas font-sans flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-ml-surface border border-ml-line rounded-2xl p-8 shadow-2xl text-[13px]">
          <Link to="/" className="flex items-center justify-center mb-8">
            <MusicLabBrand />
          </Link>

          <h2 className="text-xl text-ml-fg-strong text-center mb-6">{t(locale, "signup.title")}</h2>

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="email" className="block text-ml-fg-muted mb-1.5 text-[10px]">
                {t(locale, "signup.email")}
              </label>
              <input
                type="email"
                id="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-ml-canvas border border-ml-line rounded-lg px-4 py-2.5 text-ml-fg focus:border-ml-accent focus:outline-none transition-colors"
                placeholder="producer@example.com"
              />
            </div>

            <div>
              <label htmlFor="username" className="block text-ml-fg-muted mb-1.5 text-[10px]">
                {t(locale, "signup.username")}
              </label>
              <input
                type="text"
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-ml-canvas border border-ml-line rounded-lg px-4 py-2.5 text-ml-fg focus:border-ml-accent focus:outline-none transition-colors"
                placeholder="producer_99"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-ml-fg-muted mb-1.5 text-[10px]">
                {t(locale, "signup.password")}
              </label>
              <input
                type="password"
                id="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-ml-canvas border border-ml-line rounded-lg px-4 py-2.5 text-ml-fg focus:border-ml-accent focus:outline-none transition-colors"
                placeholder="••••••••"
              />
            </div>

            {error && <p className="text-[12px] text-ml-danger-text">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-ml-accent font-medium text-white py-3 rounded-full hover:bg-ml-accent-hover transition-colors mt-4 flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {t(locale, "signup.submit")}
            </button>
          </form>

          <p className="text-center text-ml-fg-muted mt-6 text-[12px]">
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
