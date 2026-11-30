import React, { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { LogOut, User, ChevronLeft, ChevronRight, Moon, Sun } from "lucide-react";
import { toast } from "sonner";
import { useAuthStore } from "../../store/authStore";
import { useLocaleStore } from "../../store/localeStore";
import { useProfileImagesStore } from "../../store/profileImagesStore";
import { useThemeStore } from "../../store/themeStore";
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
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const logout = useAuthStore((s) => s.logout);
  const user = useAuthStore((s) => s.user);
  const locale = useLocaleStore((s) => s.locale);
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const profileAvatarUrl = useProfileImagesStore((s) => s.images.avatarUrl);
  const hydrateImages = useProfileImagesStore((s) => s.hydrate);
  const menuRef = useRef<HTMLDivElement>(null);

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
      <aside
        className={`${
          isCollapsed ? "w-[68px]" : "w-60"
        } bg-ml-surface border-r border-ml-line flex flex-col transition-[width] duration-200 ease-out shrink-0 z-30 overflow-visible relative`}
      >
        <button
          type="button"
          onClick={() => setIsCollapsed(!isCollapsed)}
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="absolute -right-3 top-[22px] w-6 h-6 bg-ml-surface border border-ml-line-strong rounded-full flex items-center justify-center text-ml-fg-muted hover:text-ml-fg-strong hover:border-ml-fg-subtle transition-colors z-50 shadow-ml-card"
        >
          {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
        </button>

        <div className={`flex items-center gap-3 h-16 px-4 shrink-0 ${isCollapsed ? "justify-center" : ""}`}>
          <MusicLabLogo size={30} />
          {!isCollapsed && <span className="text-[15px] text-ml-fg-strong font-bold tracking-tight truncate">{title}</span>}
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
                {!isCollapsed && <span className="truncate text-[13px]">{link.label}</span>}
              </>
            );

            const className = `flex items-center gap-3 h-10 rounded-lg transition-colors ${
              isCollapsed ? "justify-center px-0" : "px-3"
            } ${
              isActive
                ? "bg-ml-accent-soft text-ml-accent-text font-semibold"
                : "text-ml-fg-muted font-medium hover:text-ml-fg-strong hover:bg-ml-hover"
            }`;

            if (link.path) {
              return (
                <Link key={idx} to={link.path} className={className} title={isCollapsed ? link.label : undefined}>
                  {content}
                </Link>
              );
            }

            return (
              <button
                key={idx}
                onClick={() => link.id && onLinkClick?.(link.id)}
                className={`w-full ${className}`}
                title={isCollapsed ? link.label : undefined}
              >
                {content}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-ml-line">
          <button
            onClick={handleLogout}
            className={`w-full flex items-center gap-3 h-10 rounded-lg text-ml-fg-muted hover:text-ml-danger-text hover:bg-ml-danger/10 transition-colors font-medium ${
              isCollapsed ? "justify-center px-0" : "px-3"
            }`}
            title={isCollapsed ? t(locale, "nav.logout") : undefined}
          >
            <LogOut className="w-[18px] h-[18px] flex-shrink-0" />
            {!isCollapsed && <span>{t(locale, "nav.logout")}</span>}
          </button>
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
                <div className="absolute right-0 top-full mt-2 w-56 bg-ml-surface border border-ml-line rounded-xl shadow-ml-pop py-1.5 z-50 overflow-hidden">
                  {user && (
                    <div className="px-3.5 py-2 mb-1 border-b border-ml-line">
                      <p className="text-ml-fg-strong font-semibold text-[13px] truncate">{user.username}</p>
                      <p className="text-ml-fg-subtle text-[11px] truncate">{user.email}</p>
                    </div>
                  )}
                  <Link
                    to="/profile"
                    onClick={() => setShowProfileMenu(false)}
                    className={`w-full flex items-center gap-2.5 px-3.5 py-2 transition-colors text-left ${
                      location.pathname === "/profile"
                        ? "text-ml-accent-text bg-ml-accent-soft font-semibold"
                        : "text-ml-fg hover:text-ml-fg-strong hover:bg-ml-hover"
                    }`}
                  >
                    <User className="w-4 h-4" />
                    <span>{t(locale, "nav.profile")}</span>
                  </Link>
                  <button
                    onClick={toggleTheme}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-ml-fg hover:text-ml-fg-strong hover:bg-ml-hover transition-colors text-left"
                  >
                    {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                    <span>{t(locale, theme === "dark" ? "theme.light" : "theme.dark")}</span>
                  </button>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-ml-danger-text hover:bg-ml-danger/10 transition-colors text-left"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{t(locale, "nav.logout")}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto relative">
          <div className="h-full">{children}</div>
        </div>
      </main>
    </div>
  );
}
