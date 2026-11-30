import { Link } from "react-router";
import { Music, Waves, Radio } from "lucide-react";
import { MusicLabBrand } from "../components/MusicLabLogo";
import { ThemeToggle } from "../components/ThemeToggle";
import { useLocaleStore } from "../../store/localeStore";
import { t } from "../../lib/i18n";

export function LandingPage() {
  const locale = useLocaleStore((s) => s.locale);

  return (
    <div className="min-h-screen bg-ml-canvas font-sans">
      <nav className="flex items-center justify-between px-8 py-6 border-b border-ml-line bg-ml-surface">
        <MusicLabBrand />
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link to="/login" className="text-ml-fg-muted hover:text-ml-fg-strong transition-colors text-sm font-medium">
            {t(locale, "landing.login")}
          </Link>
          <Link
            to="/signup"
            className="bg-ml-accent text-white px-5 py-2 rounded-full hover:bg-ml-accent-hover transition-none text-sm font-medium"
          >
            {t(locale, "landing.signup")}
          </Link>
        </div>
      </nav>

      <div className="container mx-auto px-8 py-24">
        <div className="max-w-4xl mx-auto text-center">
          <div className="flex justify-center gap-4 mb-10 opacity-60">
            <div className="w-16 h-16 border-2 border-ml-danger rounded-2xl flex items-center justify-center rotate-12">
              <Waves className="w-8 h-8 text-ml-danger-text" />
            </div>
            <div className="w-16 h-16 border-2 border-ml-accent rounded-2xl flex items-center justify-center -rotate-6">
              <Radio className="w-8 h-8 text-ml-accent-text" />
            </div>
            <div className="w-16 h-16 border-2 border-ml-ok rounded-2xl flex items-center justify-center rotate-6">
              <Music className="w-8 h-8 text-ml-ok-text" />
            </div>
          </div>

          <h1 className="text-6xl mb-6 text-ml-fg-strong font-bold tracking-tight">
            {t(locale, "landing.heroTitle")}{" "}
            <span className="font-bold text-ml-accent-text">{t(locale, "landing.heroHighlight")}</span>
          </h1>

          <p className="text-xl text-ml-fg-muted mb-12 max-w-2xl mx-auto">{t(locale, "landing.heroDesc")}</p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/signup"
              className="bg-ml-accent text-white px-8 py-3 rounded-full hover:bg-ml-accent-hover transition-none text-sm font-medium"
            >
              {t(locale, "landing.getStarted")}
            </Link>
            <Link
              to="/login"
              className="border border-ml-line text-ml-fg px-8 py-3 rounded-full hover:bg-ml-hover transition-colors text-sm font-semibold"
            >
              {t(locale, "landing.exploreDemo")}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
