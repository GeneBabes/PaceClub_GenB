"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, ArrowUpRight, BarChart3, Bell, ChevronRight, FlaskConical, Gift, Home, MapPin, Menu, MessageCircle, PanelLeftClose, PanelLeftOpen, ShieldCheck, Trophy, Upload, Users, UsersRound, X, type LucideIcon } from "lucide-react";
import { Brand } from "./brand";
import { checked, db, rpc, useData } from "./data";

type NavItem = { href: string; label: string; icon: LucideIcon };
const groups: { label: string; items: NavItem[] }[] = [
  { label: "Your progress", items: [
    { href: "/home", label: "Overview", icon: Home },
    { href: "/activities", label: "Activities", icon: Activity },
    { href: "/analytics", label: "Analytics", icon: BarChart3 },
  ] },
  { label: "Explore", items: [
    { href: "/play", label: "Play", icon: Trophy },
    { href: "/clubs", label: "Clubs", icon: UsersRound },
    { href: "/territory", label: "Territory", icon: MapPin },
  ] },
  { label: "Connect", items: [
    { href: "/community", label: "Community", icon: Users },
    { href: "/chat", label: "Messages", icon: MessageCircle },
  ] },
];
const extras: NavItem[] = [
  { href: "/rewards", label: "Rewards", icon: Gift },
  { href: "/notifications", label: "Updates", icon: Bell },
  { href: "/import", label: "Import GPX", icon: Upload },
  { href: "/practice", label: "Practice lab", icon: FlaskConical },
];
export type ShellUser = { id: string; name: string; clan: number | null };

export function AppShell({ children, user, role = "athlete", preview = false }: {
  children: ReactNode; user: ShellUser; role?: string; preview?: boolean;
}) {
  const pathname = usePathname();
  const [pinned, setPinned] = useState(false);
  const [peek, setPeek] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const railButton = useRef<HTMLButtonElement>(null);
  const cosmetics = useData("app-cosmetics-" + user.id, async () => checked(
    await db().from("user_inventory").select("item_id").eq("user_id", user.id).eq("equipped", true),
  ) as { item_id: string }[], ["user_inventory"], !preview);
  const version = useData("app-version", () => rpc<string>("pc_app_version"), [], !preview);
  useEffect(() => {
    try { setPinned(localStorage.getItem("paceclub.sidebar.pinned") === "true"); } catch { /* Storage is optional. */ }
  }, []);
  useEffect(() => {
    const items = cosmetics.data || [];
    document.documentElement.dataset.theme = items.some(i => i.item_id.endsWith("0002")) ? "sunrise" : "forest";
    document.documentElement.dataset.frame = items.some(i => i.item_id.endsWith("0003")) ? "gold" : "";
    document.documentElement.dataset.bubble = items.some(i => i.item_id.endsWith("0005")) ? "sage" : "";
    return () => { delete document.documentElement.dataset.theme; delete document.documentElement.dataset.frame; delete document.documentElement.dataset.bubble; };
  }, [cosmetics.data]);
  useEffect(() => { drawer.current?.close(); setPeek(false); }, [pathname]);
  function togglePin() {
    const value = !pinned;
    setPinned(value); setPeek(false);
    try { localStorage.setItem("paceclub.sidebar.pinned", String(value)); } catch { /* Storage is optional. */ }
  }
  const allItems = [...groups.flatMap(g => g.items), ...extras, { href: "/profile", label: "Profile" }, { href: "/moderation", label: "Moderation" }];
  const title = allItems.find(i => pathname === i.href || pathname.startsWith(i.href + "/"))?.label || "Overview";
  const initials = user.name.trim().split(/\s+/).slice(0, 2).map(n => n[0]).join("").toUpperCase() || "PC";
  function navLink(item: NavItem, close = false) {
    const Icon = item.icon;
    return <Link key={item.href} href={item.href} className="pc-nav-link" aria-label={item.label}
      aria-current={pathname === item.href || pathname.startsWith(item.href + "/") ? "page" : undefined}
      onClick={() => { if (close) drawer.current?.close(); }}>
      <Icon size={21} strokeWidth={1.8} aria-hidden="true" /><span className="nav-label">{item.label}</span>
    </Link>;
  }
  function navigation(mobile = false) {
    return <>
      <div className="sidebar-brand"><Brand />{mobile && <button className="icon-button sidebar-close" onClick={() => drawer.current?.close()} aria-label="Close navigation"><X size={22} /></button>}</div>
      <nav aria-label={mobile ? "Mobile navigation" : "Main navigation"} className="pc-nav">
        {groups.map(group => <div className="nav-group" key={group.label}>
          <p className="nav-group-label">{group.label}</p>
          {group.items.map(item => navLink(item, mobile))}
        </div>)}
        <div className="nav-group nav-utilities">
          <p className="nav-group-label">Your space</p>
          {extras.map(item => navLink(item, mobile))}
          {["admin", "moderator"].includes(role) && navLink({ href: "/moderation", label: "Moderation", icon: ShieldCheck }, mobile)}
        </div>
      </nav>
      <Link href="/profile" className="sidebar-profile" onClick={() => { if (mobile) drawer.current?.close(); }} aria-label={user.name + ", profile"}>
        <span className="profile-initial">{initials}</span>
        <span className="nav-label profile-copy"><strong>{user.name}</strong><small>{["Your profile", "Virtus", "Sapientia", "Constantia", "Libertas"][user.clan || 0] || "Your profile"}</small></span>
        <ChevronRight size={17} className="nav-label" aria-hidden="true" />
      </Link>
      {!mobile && <button className="sidebar-pin" onClick={togglePin} aria-pressed={pinned} aria-label={pinned ? "Unpin sidebar" : "Pin sidebar open"}>
        {pinned ? <PanelLeftClose size={20} /> : <PanelLeftOpen size={20} />}<span className="nav-label">{pinned ? "Collapse sidebar" : "Pin sidebar open"}</span>
      </button>}
    </>;
  }
  return <div className="pc-shell" data-pinned={pinned}>
    <a className="skip-link" href="#main-content">Skip to content</a>
    <aside id="desktop-sidebar" className="pc-sidebar" data-expanded={pinned || peek}
      onPointerEnter={e => { if (e.pointerType === "mouse") setPeek(true); }} onPointerLeave={e => { if (!e.currentTarget.contains(document.activeElement)) setPeek(false); }}
      onFocusCapture={() => setPeek(true)} onBlurCapture={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPeek(false); }}
      onKeyDown={e => { if (e.key === "Escape") { setPeek(false); railButton.current?.focus(); } }}>
      {navigation()}
    </aside>
    <dialog ref={drawer} className="mobile-nav" aria-label="PaceClub navigation"
      onClose={() => { setDrawerOpen(false); menuButton.current?.focus(); }}
      onClick={e => { if (e.target === e.currentTarget) drawer.current?.close(); }}>
      <div className="mobile-nav-inner">{navigation(true)}</div>
    </dialog>
    <div className="pc-workspace">
      <header className="pc-topbar">
        <div className="topbar-location">
          <button ref={menuButton} className="icon-button mobile-menu-button" aria-label="Open navigation" aria-expanded={drawerOpen} onClick={() => { drawer.current?.showModal(); setDrawerOpen(true); }}><Menu size={21} /></button>
          <button ref={railButton} className="icon-button desktop-menu-button" aria-controls="desktop-sidebar" aria-expanded={pinned || peek} aria-label={pinned ? "Collapse sidebar" : "Pin sidebar open"} onClick={togglePin}><PanelLeftOpen size={20} /></button>
          <span className="breadcrumb-root">Your space</span><ChevronRight size={14} aria-hidden="true" /><strong>{title}</strong>
        </div>
        <div className="topbar-actions">
          {preview && <span className="preview-badge">Preview · example data</span>}
          <Link className="icon-button" href="/notifications" aria-label="Your updates"><Bell size={20} /></Link>
          <Link className="topbar-avatar" href="/profile" aria-label="Your profile">{initials}</Link>
        </div>
      </header>
      <main className="pc-main" id="main-content" tabIndex={-1}>
        {version.error && <div className="feedback-error" role="alert"><div><strong>Some features couldn’t connect.</strong><p>Please try again. If this continues, contact your project administrator.</p></div><button className="secondary" onClick={version.reload}>Retry</button></div>}
        {children}
        <footer className="pc-footer"><span>Your pace. Your community.</span><span>Made for every little step <ArrowUpRight size={13} aria-hidden="true" /></span></footer>
      </main>
    </div>
  </div>;
}
