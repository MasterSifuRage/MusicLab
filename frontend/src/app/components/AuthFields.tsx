import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useLocaleStore } from "../../store/localeStore";
import { t } from "../../lib/i18n";

export const authFieldClass =
  "w-full h-11 bg-ml-canvas border border-ml-line rounded-lg px-3.5 text-[14px] text-ml-fg placeholder:text-ml-fg-subtle focus:border-ml-accent focus:outline-none";

export function AuthLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="block text-[13px] text-ml-fg mb-1.5">
      {children}
    </label>
  );
}

export function PasswordField({
  id,
  value,
  onChange,
  autoComplete,
  placeholder,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  placeholder?: string;
}) {
  const locale = useLocaleStore((s) => s.locale);
  const [visible, setVisible] = useState(false);
  const label = t(locale, visible ? "auth.hidePassword" : "auth.showPassword");

  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        placeholder={placeholder}
        className={`${authFieldClass} pr-11`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={label}
        title={label}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-md text-ml-fg-muted hover:text-ml-fg-strong"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 18 18" className="h-4 w-4" aria-hidden>
      <path fill="#4285F4" d="M17.6 9.2c0-.6-.1-1.2-.2-1.8H9v3.4h4.8a4.1 4.1 0 0 1-1.8 2.7v2.2h2.9c1.7-1.6 2.7-3.9 2.7-6.5z" />
      <path fill="#34A853" d="M9 18c2.4 0 4.5-.8 6-2.2l-2.9-2.2c-.8.6-1.9.9-3.1.9-2.4 0-4.4-1.6-5.1-3.8H.9v2.3A9 9 0 0 0 9 18z" />
      <path fill="#FBBC05" d="M3.9 10.7a5.4 5.4 0 0 1 0-3.4V5H.9a9 9 0 0 0 0 8l3-2.3z" />
      <path fill="#EA4335" d="M9 3.6c1.3 0 2.5.5 3.4 1.3l2.6-2.6A9 9 0 0 0 .9 5l3 2.3C4.6 5.2 6.6 3.6 9 3.6z" />
    </svg>
  );
}

function FacebookMark() {
  return (
    <svg viewBox="0 0 18 18" className="h-4 w-4" aria-hidden>
      <circle cx="9" cy="9" r="9" fill="#1877F2" />
      <path fill="#fff" d="M10.1 14.2V9.6h1.5l.2-1.7h-1.7V6.8c0-.5.1-.8.8-.8h.9V4.4c-.2 0-.7-.1-1.4-.1-1.4 0-2.3.8-2.3 2.4v1.2H6.6v1.7h1.5v4.6h2z" />
    </svg>
  );
}

const MARKS = {
  Google: GoogleMark,
  Facebook: FacebookMark,
};

/** Disabled social buttons. The accounts do not exist, so the row cannot be activated. */
export function SocialContinue({ providers }: { providers: Array<"Google" | "Facebook"> }) {
  const locale = useLocaleStore((s) => s.locale);
  const soon = t(locale, "auth.soon");

  return (
    <div className="mt-5">
      <div className="flex items-center gap-3 text-[12px] text-ml-fg-muted">
        <span className="h-px flex-1 bg-ml-line" />
        {t(locale, "auth.orContinue")}
        <span className="h-px flex-1 bg-ml-line" />
      </div>
      <div className="mt-4 flex gap-3">
        {providers.map((name) => {
          const Mark = MARKS[name];
          return (
            <button
              key={name}
              type="button"
              disabled
              title={soon}
              aria-label={`${name}. ${soon}`}
              className="flex h-11 flex-1 cursor-not-allowed items-center justify-center gap-2 rounded-full bg-ml-raised text-ml-fg-strong"
            >
              <Mark />
              <span className="text-[11px] text-ml-fg-muted">{soon}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
