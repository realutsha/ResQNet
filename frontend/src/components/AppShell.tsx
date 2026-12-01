import React, { useState } from "react";
import { NavLink, useLocation, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Shield,
  LayoutDashboard,
  FileSpreadsheet,
  AlertCircle,
  Map,
  Search,
  Package,
  Menu,
  X,
  PhoneCall,
  Globe,
  LogIn,
  LogOut,
  User as UserIcon,
} from "lucide-react";
import { DemoBanner } from "./DemoBanner";
import { EmergencyNotice } from "./EmergencyNotice";
import { useAuth } from "../shared/contexts/useAuth";
import { isDemoModeEnabled } from "../shared/api/firebase";

interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, profile, isAuthenticated, isCoordinator, signOut } = useAuth();

  const toggleLanguage = () => {
    const nextLang = i18n.language === "bn" ? "en" : "bn";
    i18n.changeLanguage(nextLang);
  };

  const navItems = [
    { to: "/", label: t("nav.dashboard"), icon: LayoutDashboard },
    { to: "/reports", label: t("nav.reports"), icon: FileSpreadsheet },
    { to: "/report", label: t("nav.reportEmergency"), icon: AlertCircle, isAction: true },
    { to: "/map", label: t("nav.map"), icon: Map },
    { to: "/track", label: t("nav.track"), icon: Search },
    { to: "/resources", label: t("nav.resources"), icon: Package },
    ...(isCoordinator
      ? [{ to: "/coordinator", label: t("nav.coordinator"), icon: Shield }]
      : []),
  ];

  const isDemoMode = isDemoModeEnabled();

  return (
    <div className="min-h-screen flex flex-col bg-bg text-ink font-sans">
      {/* Top Demo Banner (strictly gated behind explicit VITE_DEMO_MODE=true) */}
      <DemoBanner show={isDemoMode} />

      {/* Main Brand Header */}
      <header className="bg-navy-900 text-surface border-b border-navy-700 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-14">
          {/* Logo & Brand */}
          <div className="flex items-center gap-6">
            <NavLink to="/" className="flex items-center gap-2 font-bold text-lg tracking-tight text-surface">
              <Shield size={22} className="text-action-orange" strokeWidth={2} />
              <div className="flex flex-col">
                <span className="leading-tight">{t("app.name")}</span>
                <span className="text-[10px] text-navy-100 font-normal leading-tight hidden sm:inline">
                  {t("app.tagline")}
                </span>
              </div>
            </NavLink>

            {/* Desktop Navigation Links */}
            <nav className="hidden md:flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.to;
                if (item.isAction) {
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className="ml-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-action-orange text-surface hover:opacity-95 transition"
                    >
                      <Icon size={14} strokeWidth={2} />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                }
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition ${
                      isActive
                        ? "bg-navy-700 text-surface font-semibold"
                        : "text-navy-100 hover:bg-navy-700/50 hover:text-surface"
                    }`}
                  >
                    <Icon size={14} strokeWidth={1.75} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-3">
            {/* 999 Hotline Callout */}
            <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded bg-critical/20 border border-critical/40 text-surface text-xs font-medium">
              <PhoneCall size={13} className="text-action-orange" />
              <span>{t("nav.emergency999")}: 999</span>
            </div>

            {/* Language Switcher */}
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-surface border border-navy-700 bg-navy-700/60 hover:bg-navy-700 px-2.5 py-1 rounded transition"
              title="Toggle Bengali / English"
            >
              <Globe size={13} />
              <span>{t("nav.languageToggle")}</span>
            </button>

            {/* User Account / Sign In Pill */}
            {isAuthenticated && user ? (
              <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-navy-700">
                <Link
                  to="/login"
                  className="flex items-center gap-1.5 text-xs text-surface hover:text-navy-100 transition"
                  title={user.email || undefined}
                >
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || "User"}
                      className="w-6 h-6 rounded-full border border-surface/40 object-cover"
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-navy-700 text-surface flex items-center justify-center">
                      <UserIcon size={13} />
                    </div>
                  )}
                  <span className="font-medium max-w-[90px] truncate">
                    {user.displayName?.split(" ")[0] || "Account"}
                  </span>
                  {profile?.role && (
                    <span className="text-[10px] bg-navy-700 text-navy-100 px-1 py-0.5 rounded">
                      {t(`auth.role${profile.role.charAt(0).toUpperCase() + profile.role.slice(1)}`)}
                    </span>
                  )}
                </Link>
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="text-navy-100 hover:text-surface p-1 rounded transition"
                  title={t("auth.signOut")}
                  aria-label={t("auth.signOut")}
                >
                  <LogOut size={14} />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-surface bg-navy-700/60 hover:bg-navy-700 border border-navy-700 px-2.5 py-1 rounded transition"
              >
                <LogIn size={13} />
                <span>{t("auth.signIn")}</span>
              </Link>
            )}

            {/* Mobile Menu Hamburger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden text-surface p-1 rounded hover:bg-navy-700 transition"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <nav className="md:hidden border-t border-navy-700 bg-navy-900 px-4 pt-2 pb-4 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.to;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2 px-3 py-2 rounded text-sm font-medium ${
                    item.isAction
                      ? "bg-action-orange text-surface font-semibold mt-2"
                      : isActive
                      ? "bg-navy-700 text-surface"
                      : "text-navy-100 hover:bg-navy-700/50"
                  }`}
                >
                  <Icon size={16} strokeWidth={1.75} />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}

            {/* Mobile Auth Status */}
            <div className="pt-2 border-t border-navy-700 mt-2 space-y-2">
              {isAuthenticated && user ? (
                <div className="flex items-center justify-between px-3 py-1.5 bg-navy-700/50 rounded text-xs">
                  <div className="flex items-center gap-2 truncate">
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt=""
                        className="w-5 h-5 rounded-full"
                      />
                    ) : (
                      <UserIcon size={14} className="text-surface" />
                    )}
                    <span className="text-surface font-medium truncate">
                      {user.displayName || user.email}
                    </span>
                    {profile?.role && (
                      <span className="text-[10px] text-navy-100 bg-navy-900/60 px-1 py-0.5 rounded">
                        {t(`auth.role${profile.role.charAt(0).toUpperCase() + profile.role.slice(1)}`)}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      signOut();
                      setMobileMenuOpen(false);
                    }}
                    className="text-critical text-xs hover:underline flex items-center gap-1 ml-2"
                  >
                    <LogOut size={12} />
                    <span>{t("auth.signOut")}</span>
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center gap-2 bg-navy-700 text-surface px-3 py-2 rounded text-xs font-semibold"
                >
                  <LogIn size={14} />
                  <span>{t("auth.signIn")}</span>
                </Link>
              )}
            </div>

            <div className="pt-2 border-t border-navy-700 mt-2 flex items-center justify-between text-xs text-navy-100 px-1">
              <span>{t("nav.emergency999")}</span>
              <span className="font-bold text-action-orange">999</span>
            </div>
          </nav>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {children}
      </main>

      {/* Fixed Emergency Notice */}
      <EmergencyNotice />
    </div>
  );
};

export default AppShell;
