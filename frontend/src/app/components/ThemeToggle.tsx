import { Moon, Sun } from "lucide-react";
import { useThemeStore } from "../../store/themeStore";
import { useLocaleStore } from "../../store/localeStore";
import { t } from "../../lib/i18n";

/** Icon button that flips between the light and dark theme. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const theme = useThemeStore((s) => s.theme);
  const toggle = useThemeStore((s) => s.toggleTheme);
  const locale = useLocaleStore((s) => s.locale);
  const label = t(locale, theme === "dark" ? "theme.toLight" : "theme.toDark");

  return (
    <button
      type="button"
      onClick={toggle}
      title={label}
      aria-label={label}
      className={`w-9 h-9 rounded-full flex items-center justify-center text-ml-fg-muted hover:text-ml-fg-strong hover:bg-ml-hover transition-colors ${className}`}
    >
      {theme === "dark" ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
    </button>
  );
}
