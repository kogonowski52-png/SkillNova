"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  Boxes,
  ChartNoAxesColumn,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  ClipboardCheck,
  FileCheck2,
  Files,
  Globe2,
  KeyRound,
  LayoutDashboard,
  ListChecks,
  Menu,
  Moon,
  Newspaper,
  PanelLeftClose,
  PanelLeftOpen,
  Route,
  Scale,
  Search,
  Server,
  Settings,
  Shield,
  ShoppingBag,
  Sun,
  Tags,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import { signOut } from "@/lib/auth/actions";
import { BrandMark } from "@/components/brand";
import { adminHref, can, menu, roleNames } from "@/lib/admin/access";
import type { Role } from "@/lib/supabase/database";

const icons = {
  dashboard: LayoutDashboard,
  chart: ChartNoAxesColumn,
  activity: Activity,
  book: BookOpen,
  ready: ClipboardCheck,
  category: Tags,
  media: Files,
  bank: Boxes,
  exam: FileCheck2,
  award: BadgeCheck,
  users: Users,
  key: KeyRound,
  support: CircleHelp,
  shield: Shield,
  price: WalletCards,
  box: Boxes,
  route: Route,
  cart: ShoppingBag,
  website: Globe2,
  article: Newspaper,
  search: Search,
  law: Scale,
  list: ListChecks,
  settings: Settings,
  server: Server,
};

export function AdminShell({
  role,
  name,
  mfa,
  initialDark = false,
  children,
}: {
  role: Role;
  name: string;
  mfa: boolean;
  initialDark?: boolean;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const section = path.split("/")[2] ?? "";
  const available = menu
    .map((group) => ({
      ...group,
      links: group.links.filter((link) => can(role, link[2])),
    }))
    .filter((group) => group.links.length);
  const title =
    available
      .flatMap((group) => group.links)
      .find((link) => link[0] === section)?.[1] ??
    (section === "mfa" ? "Zabezpieczenie konta" : "Wyszukiwanie");
  const [collapsed, setCollapsed] = useState(false);
  const [dark, setDark] = useState(initialDark);
  const drawer = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        search.current?.focus();
      }
    };
    addEventListener("keydown", handle);
    return () => removeEventListener("keydown", handle);
  }, []);
  const navigation = (mobile = false) => (
    <nav aria-label="Administracja">
      {available.map((group) => (
        <div className="adm-nav-group" key={group.title}>
          <p>{group.title}</p>
          {group.links.map(([segment, label, , icon]) => {
            const Icon = icons[icon];
            return (
              <Link
                key={segment}
                href={adminHref(segment)}
                aria-current={section === segment ? "page" : undefined}
                onClick={mobile ? () => drawer.current?.close() : undefined}
                title={label}
              >
                <Icon size={16} aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
  return (
    <div
      className="adm-root"
      data-admin-theme={dark ? "dark" : "light"}
      data-collapsed={collapsed || undefined}
    >
      <a className="adm-skip" href="#tresc">
        Przejdź do treści
      </a>
      <aside className="adm-sidebar">
        <Link href={adminHref()} className="adm-brand">
          <BrandMark />
          <span>
            <b>Kursavio</b>
            <small>Centrum zarządzania</small>
          </span>
        </Link>
        {navigation()}
        <Link href="/" className="adm-back">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Strona publiczna</span>
        </Link>
      </aside>
      <dialog
        ref={drawer}
        className="adm-drawer"
        aria-label="Menu administracji"
        onClick={(event) => {
          if (event.target === event.currentTarget) drawer.current?.close();
        }}
      >
        <div>
          <div className="adm-drawer-heading">
            <span>Kursavio</span>
            <button
              type="button"
              className="adm-icon"
              aria-label="Zamknij menu"
              onClick={() => drawer.current?.close()}
            >
              <X size={20} />
            </button>
          </div>
          {navigation(true)}
          <Link href="/" className="adm-back">
            <ArrowLeft size={16} /> Strona publiczna
          </Link>
        </div>
      </dialog>
      <div className="adm-work">
        <header className="adm-top">
          <button
            type="button"
            className="adm-icon adm-toggle"
            aria-label={collapsed ? "Rozwiń menu" : "Zwiń menu"}
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? (
              <PanelLeftOpen size={19} />
            ) : (
              <PanelLeftClose size={19} />
            )}
          </button>
          <button
            type="button"
            className="adm-icon adm-mobile-toggle"
            aria-label="Otwórz menu"
            onClick={() => drawer.current?.showModal()}
          >
            <Menu size={21} />
          </button>
          <div className="adm-breadcrumb">
            <Link href={adminHref()}>Administracja</Link>
            <ChevronRight size={13} />
            <span>{title}</span>
          </div>
          <form
            className="adm-search"
            action={adminHref("szukaj")}
            role="search"
          >
            <Search size={16} />
            <input
              ref={search}
              name="q"
              aria-label="Szukaj w administracji"
              placeholder="Szukaj w administracji"
              maxLength={120}
            />
            <kbd>Ctrl K</kbd>
          </form>
          <button
            type="button"
            className="adm-icon"
            aria-label={dark ? "Włącz tryb jasny" : "Włącz tryb ciemny"}
            onClick={() => {
              setDark(!dark);
              document.cookie =
                "kursavio-admin-theme=" +
                (!dark ? "dark" : "light") +
                "; Path=/administracja; SameSite=Lax; Max-Age=31536000";
            }}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <details className="adm-profile">
            <summary>
              <span className="adm-avatar">
                {name.trim().slice(0, 1).toUpperCase() || "K"}
              </span>
              <span className="adm-profile-name">
                <b>{name || "Moje konto"}</b>
                <small>{roleNames[role]}</small>
              </span>
              <ChevronDown size={14} />
            </summary>
            <div className="adm-popover">
              <Link href="/panel">
                Panel kursanta <ArrowUpRight size={14} />
              </Link>
              <Link href={adminHref("mfa")}>
                {mfa ? "Zabezpieczenie konta" : "Włącz MFA"}{" "}
                <Shield size={14} />
              </Link>
              <Link href="/">
                Strona publiczna <ArrowUpRight size={14} />
              </Link>
              <form action={signOut}>
                <button type="submit">Wyloguj się</button>
              </form>
            </div>
          </details>
        </header>
        <main id="tresc" className="adm-main">
          {children}
        </main>
      </div>
    </div>
  );
}
