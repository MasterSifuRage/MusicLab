import React, { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { User, X } from "lucide-react";
import { toast } from "sonner";
import { useAuthStore } from "../../store/authStore";
import { useLocaleStore } from "../../store/localeStore";
import { useProfileImagesStore } from "../../store/profileImagesStore";
import { t } from "../../lib/i18n";
import { MusicLabLogo } from "./MusicLabLogo";
import { ThemeToggle } from "./ThemeToggle";

interface SidebarLink {
  icon: React.ElementType;
  label: string;
  path?: string;
  id?: string;
}

interface SidebarLayoutProps {
  title: string;
  sidebarLinks: SidebarLink[];
  activeId?: string;
  onLinkClick?: (id: string) => void;
  headerCenter?: React.ReactNode;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
  avatarColor?: string;
}

export function SidebarLayout({
  title,
  sidebarLinks,
  activeId,
  onLinkClick,
  headerCenter,
  headerActions,
  children,
  avatarColor = "from-ml-accent to-ml-ok",
}: SidebarLayoutProps) {
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const logout = useAuthStore((s) => s.logout);
  const user = useAuthStore((s) => s.user);
  const locale = useLocaleStore((s) => s.locale);
  const profileAvatarUrl = useProfileImagesStore((s) => s.images.avatarUrl);
  const hydrateImages = useProfileImagesStore((s) => s.hydrate);
  const menuRef = useRef<HTMLDivElement>(null);
  const pageTexture: React.CSSProperties = {
    backgroundImage: "radial-gradient(color-mix(in srgb, var(--ml-fg-subtle) 28%, transparent) 1px, transparent 1px)",
    backgroundSize: "22px 22px",
  };

  useEffect(() => {
    if (user?.id) hydrateImages(user.id);
  }, [user?.id, hydrateImages]);

  const handleLogout = () => {
    logout();
    toast.success(t(locale, "auth.signedOut"));
    navigate("/login");
  };

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowProfileMenu(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="min-h-screen bg-ml-canvas flex font-sans text-[13px] select-none text-ml-fg">
      {/* Left Sidebar */}
      <aside className="w-[220px] bg-ml-surface/90 backdrop-blur border-r border-ml-line flex flex-col shrink-0 z-30 overflow-visible relative">
        <div className="flex items-center gap-2.5 h-16 px-4 shrink-0">
          <MusicLabLogo size={28} />
          <span className="text-[15px] text-ml-fg-strong font-semibold tracking-normal truncate">{title}</span>
        </div>

        <nav className="flex-1 flex flex-col gap-1 px-3 py-2 overflow-y-auto no-scrollbar">
          {sidebarLinks.map((link, idx) => {
            const Icon = link.icon;
            const isActive =
              link.id && activeId !== undefined
                ? activeId === link.id
                : link.path
                  ? link.path.includes("?")
                    ? `${location.pathname}${location.search}` === link.path
                    : location.pathname === link.path && location.search === ""
                  : false;

            const content = (
              <>
                <Icon className={`w-[18px] h-[18px] flex-shrink-0 ${isActive ? "text-ml-accent-text" : "text-ml-fg-subtle"}`} />
                <span className="truncate text-[13px]">{link.label}</span>
              </>
            );

            const className = `flex items-center gap-3 h-10 rounded-lg px-3 transition-colors ${
              isActive
                ? "bg-ml-raised text-ml-fg-strong font-semibold"
                : "text-ml-fg-muted font-medium hover:text-ml-fg-strong hover:bg-ml-hover"
            }`;

            if (link.path) {
              return (
                <Link key={idx} to={link.path} className={className}>
                  {content}
                </Link>
              );
            }

            return (
              <button key={idx} onClick={() => link.id && onLinkClick?.(link.id)} className={`w-full ${className}`}>
                {content}
              </button>
            );
          })}
        </nav>

        <div className="p-3 mt-auto">
          <img
            src="/marketing/cover-mixer.jpg"
            alt={t(locale, "sidebar.artAlt")}
            className="aspect-square w-full rounded-xl object-cover"
          />
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden bg-ml-canvas min-w-0 relative z-10">
        {/* Top Header */}
        <header className="bg-ml-surface/90 backdrop-blur border-b border-ml-line px-6 h-16 flex items-center justify-between flex-shrink-0 z-50">
          <div className="flex-1 min-w-0 text-[13px] font-sans">{headerCenter}</div>
          <div className="flex items-center gap-2">
            {headerActions}
            <ThemeToggle />

            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setShowProfileMenu(!showProfileMenu)}
                aria-label={t(locale, "nav.profile")}
                aria-expanded={showProfileMenu}
                className={`w-9 h-9 rounded-full ring-2 ring-transparent hover:ring-ml-accent/40 transition-shadow overflow-hidden ${
                  profileAvatarUrl ? "bg-ml-canvas" : `bg-gradient-to-br ${avatarColor}`
                }`}
              >
                {profileAvatarUrl && <img src={profileAvatarUrl} alt="" className="w-full h-full object-cover" />}
              </button>

              {showProfileMenu && (
                <div className="absolute right-0 top-full mt-2 w-64 overflow-hidden rounded-xl border border-ml-line bg-ml-surface py-2 shadow-ml-pop z-50">
                  {user && (
                    <div className="px-4 pb-2 pt-1.5">
                      <p className="truncate text-[14px] font-semibold text-ml-fg-strong">{user.username}</p>
                      <p className="truncate text-[12px] text-ml-fg-muted">{user.email}</p>
                    </div>
                  )}
                  <div className="mx-3 border-t border-ml-line" />
                  <Link
                    to="/profile"
                    onClick={() => setShowProfileMenu(false)}
                    className={`mx-1.5 mt-1 flex items-center gap-3 rounded-lg px-2.5 py-2.5 text-[14px] transition-colors ${
                      location.pathname === "/profile"
                        ? "bg-ml-raised font-semibold text-ml-fg-strong"
                        : "text-ml-fg hover:bg-ml-hover hover:text-ml-fg-strong"
                    }`}
                  >
                    <User className="h-[18px] w-[18px] text-ml-fg-muted" />
                    <span>{t(locale, "nav.profile")}</span>
                  </Link>
                  <div className="mx-3 my-1 border-t border-ml-line" />
                  <button
                    onClick={handleLogout}
                    className="mx-1.5 flex w-[calc(100%-0.75rem)] items-center gap-3 rounded-lg px-2.5 py-2.5 text-left text-[14px] text-ml-fg-strong transition-colors hover:bg-ml-hover"
                  >
                    <X className="h-[18px] w-[18px] text-ml-fg-muted" />
                    <span>{t(locale, "nav.logout")}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto relative bg-ml-canvas" style={pageTexture}>
          <div className="h-full">{children}</div>
        </div>
      </main>
    </div>
  );
}
