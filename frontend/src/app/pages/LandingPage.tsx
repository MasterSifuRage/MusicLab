import { Link } from "react-router";
import { AudioLines, Mic, SlidersHorizontal } from "lucide-react";
import { MusicLabBrand } from "../components/MusicLabLogo";
import { ThemeToggle } from "../components/ThemeToggle";
import { useLocaleStore } from "../../store/localeStore";
import { t } from "../../lib/i18n";

const wordmark = "text-[17px] font-semibold tracking-normal text-ml-fg-strong normal-case";

export function LandingPage() {
  const locale = useLocaleStore((s) => s.locale);
  const features = [
    { icon: Mic, title: "landing.feature.record.title", desc: "landing.feature.record.desc" },
    { icon: AudioLines, title: "landing.feature.arrange.title", desc: "landing.feature.arrange.desc" },
    { icon: SlidersHorizontal, title: "landing.feature.mix.title", desc: "landing.feature.mix.desc" },
  ] as const;

  return (
    <div className="min-h-screen bg-ml-canvas font-sans text-ml-fg-strong">
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-ml-line bg-ml-canvas/85 px-5 backdrop-blur md:px-10">
        <Link to="/" className="min-w-0">
          <MusicLabBrand logoSize={28} titleClassName={wordmark} />
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2">
          <ThemeToggle />
          <Link to="/login" className="px-3 py-2 text-sm text-ml-fg-muted hover:text-ml-fg-strong">
            {t(locale, "landing.login")}
          </Link>
          <Link
            to="/signup"
            className="rounded-full bg-ml-fg-strong px-4 py-2 text-sm font-medium text-ml-surface hover:opacity-90"
          >
            {t(locale, "landing.signup")}
          </Link>
        </nav>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-14 md:grid-cols-2 md:gap-16 md:px-10 md:py-20">
        <div>
          <h1 className="max-w-xl text-4xl font-semibold leading-[1.12] tracking-tight md:text-5xl">
            {t(locale, "landing.heroTitle")}
          </h1>
          <p className="mt-5 max-w-md text-[17px] leading-relaxed text-ml-fg-muted">{t(locale, "landing.heroDesc")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/signup"
              className="rounded-full bg-ml-fg-strong px-6 py-3 text-sm font-medium text-ml-surface hover:opacity-90"
            >
              {t(locale, "landing.getStarted")}
            </Link>
            <Link
              to="/login"
              className="rounded-full border border-ml-line px-6 py-3 text-sm font-medium text-ml-fg hover:bg-ml-hover"
            >
              {t(locale, "landing.exploreDemo")}
            </Link>
          </div>
        </div>
        <img
          src="/marketing/hero.jpg"
          alt={t(locale, "landing.heroAlt")}
          className="aspect-[4/5] w-full max-h-[560px] rounded-2xl object-cover"
        />
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16 md:px-10 md:pb-24">
        <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">{t(locale, "landing.productTitle")}</h2>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-ml-fg-muted">{t(locale, "landing.productDesc")}</p>
        <div className="mt-8 overflow-hidden rounded-xl border border-ml-line bg-ml-sunken">
          <img
            src="/marketing/editor.png"
            alt={t(locale, "landing.productAlt")}
            className="aspect-[2/1] w-full object-cover object-top"
          />
        </div>
      </section>

      <section className="border-t border-ml-line">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-3 md:px-10 md:py-16">
          {features.map((feature) => (
            <div key={feature.title}>
              <feature.icon className="h-5 w-5 text-ml-fg" />
              <h3 className="mt-4 text-[16px] font-semibold">{t(locale, feature.title)}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-ml-fg-muted">{t(locale, feature.desc)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="relative min-h-[440px] text-white">
        <img
          src="/marketing/studio.jpg"
          alt={t(locale, "landing.studioAlt")}
          className="absolute inset-0 h-full w-full object-cover object-[center_30%]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/45 to-black/20" />
        <div className="relative flex min-h-[440px] max-w-6xl flex-col justify-end px-5 py-14 md:px-10 md:py-16">
          <h2 className="max-w-lg text-3xl font-semibold tracking-tight">{t(locale, "landing.bandTitle")}</h2>
          <p className="mt-3 max-w-md text-[15px] text-white/85">{t(locale, "landing.bandDesc")}</p>
          <Link
            to="/signup"
            className="mt-6 w-fit rounded-full bg-white px-6 py-3 text-sm font-medium text-[#111318] hover:bg-[#e7e8ea]"
          >
            {t(locale, "landing.signup")}
          </Link>
        </div>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-ml-line px-5 py-6 md:px-10">
        <MusicLabBrand logoSize={22} titleClassName="text-[14px] font-semibold tracking-normal text-ml-fg-strong normal-case" />
        <div className="flex items-center gap-4 text-sm text-ml-fg-muted">
          <Link to="/login" className="hover:text-ml-fg-strong">
            {t(locale, "landing.login")}
          </Link>
          <Link to="/signup" className="hover:text-ml-fg-strong">
            {t(locale, "landing.signup")}
          </Link>
        </div>
      </footer>
    </div>
  );
}
