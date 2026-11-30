import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight, Bell, CalendarDays, ChevronDown, ChevronRight, CircleHelp, ClipboardList,
  CreditCard, FileText, GraduationCap, LogOut, Menu, Plus, Search, Settings, ShieldCheck,
  Sparkles, Users, Video, X
} from "lucide-react";
import type { NavGroup, Role } from "../types";
import { roles } from "../services/mockData";
import { USE_REMOTE_API } from "../services/resource";
import {
  fetchNotifications, markAllNotificationsRead, markNotificationRead, type AppNotification
} from "../services/dashboard";
import { useAuth } from "../hooks/useAuth";

/** Human-readable "x minutes ago" label for a timestamp. */
function timeAgo(iso: string): string {
  if (!iso) return "";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const mins = Math.round((Date.now() - then) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  return days < 30 ? `${days} day${days === 1 ? "" : "s"} ago` : new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** Map a notification category to the page that shows the related records. */
function pageForCategory(category: string): string {
  switch (category.toUpperCase()) {
    case "FINANCE": return "finance";
    case "LIVE_CLASS": return "live";
    case "ACADEMIC": return "assignments";
    default: return "announcements";
  }
}

type DashboardLayoutProps = {
  role: Role;
  groups: NavGroup[];
  page: string;
  pageTitle: string;
  subtitle: string;
  query: string;
  children: ReactNode;
  onNavigate: (key: string) => void;
  onChangeRole: (role: Role) => void;
  onSignOut: () => void;
  onQueryChange: (value: string) => void;
  onAddStudent: () => void;
  onNotify: (message: string) => void;
};

export default function DashboardLayout({
  role, groups, page, pageTitle, subtitle, query, children,
  onNavigate, onChangeRole, onSignOut, onQueryChange, onAddStudent, onNotify
}: DashboardLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const { user } = useAuth();
  const searchRef = useRef<HTMLInputElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Live notifications for the signed-in user (empty when running without a server).
  const notificationsQuery = useQuery({
    queryKey: ["notifications"],
    queryFn: fetchNotifications,
    enabled: USE_REMOTE_API,
    staleTime: 30_000,
    refetchInterval: 60_000
  });
  const notifications: AppNotification[] = notificationsQuery.data ?? [];
  const unreadCount = notifications.filter(note => !note.isRead).length;

  const displayName = user?.name ?? role;
  const userEmail = user?.email ?? "";
  const initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase() || "DU";

  const notificationTone = (category: string) => (category.toUpperCase() === "ACADEMIC" ? "green" : "blue");
  const notificationIcon = (category: string) => {
    switch (category.toUpperCase()) {
      case "FINANCE": return <CreditCard size={16} />;
      case "LIVE_CLASS": return <Video size={16} />;
      case "ACADEMIC": return <ClipboardList size={16} />;
      default: return <FileText size={16} />;
    }
  };

  const openNotification = (note: AppNotification) => {
    if (!note.isRead) {
      void markNotificationRead(note.id).then(() => notificationsQuery.refetch()).catch(() => undefined);
    }
    setShowNotifications(false);
    onNavigate(pageForCategory(note.category));
  };

  const markAllRead = () => {
    void markAllNotificationsRead().then(() => notificationsQuery.refetch()).catch(() => undefined);
  };

  useEffect(() => {
    if (!showNotifications) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setShowNotifications(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showNotifications]);

  // Ctrl/Cmd+K or "/" focuses search — a fast path for power users.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const typing = target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT";
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      } else if (event.key === "/" && !typing) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Close the user menu on outside click or Escape.
  useEffect(() => {
    if (!showUserMenu) return;
    const onPointer = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) setShowUserMenu(false);
    };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setShowUserMenu(false); };
    document.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [showUserMenu]);

  return <div className="app-shell">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
      <div className="brand">
        <div className="brand-mark"><GraduationCap size={25} /></div>
        <div><strong>DU-DEMS</strong><span>Distance Education</span></div>
        <button className="icon-btn sidebar-close" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={18} /></button>
      </div>
      <div className="workspace-label">WORKSPACE</div>
      <div className="role-select-wrap">
        <div className="role-avatar"><ShieldCheck size={17} /></div>
        <div className="role-copy"><span>{USE_REMOTE_API ? "Signed in as" : "Viewing as"}</span><strong>{role}</strong></div>
        {!USE_REMOTE_API && <>
          <ChevronDown size={15} className="muted-icon" />
          <select aria-label="Choose role" value={role} onChange={event => onChangeRole(event.target.value as Role)}>
            {roles.map(r => <option key={r}>{r}</option>)}
          </select>
        </>}
      </div>
      <nav className="side-nav">
        {groups.map(group => <div className="nav-group" key={group.label}>
          <p className="nav-group-label">{group.label}</p>
          {group.items.map(([label, key, Icon]) => <button key={key} className={`nav-link ${page === key ? "active" : ""}`} aria-current={page === key ? "page" : undefined} onClick={() => { setMobileOpen(false); onNavigate(key); }}>
            <Icon size={17} /><span>{label}</span>{key === "finance" && <i className="nav-dot" />}
          </button>)}
        </div>)}
      </nav>
      <div className="sidebar-bottom">
        <button className={`nav-link ${page === "help" ? "active" : ""}`} aria-current={page === "help" ? "page" : undefined} onClick={() => { setMobileOpen(false); onNavigate("help"); }}><CircleHelp size={17} /><span>Help & support</span></button>
        <button className={`nav-link ${page === "settings" ? "active" : ""}`} aria-current={page === "settings" ? "page" : undefined} onClick={() => { setMobileOpen(false); onNavigate("settings"); }}><Settings size={17} /><span>Settings</span></button>
        <button className="profile-card" onClick={() => { setMobileOpen(false); onNavigate("profile"); }} aria-label="Open my profile">
          <div className="profile-avatar">{initials}</div>
          <div className="profile-info"><strong>{displayName}</strong><span>{userEmail || role}</span></div>
          <span className="icon-btn" aria-hidden="true"><LogOut size={16} /></span>
        </button>
        <button className="nav-link signout-link" onClick={onSignOut}><LogOut size={17} /><span>Sign out</span></button>
      </div>
    </aside>

    {mobileOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}

    <main className="main-area" id="main-content">
      <header className="topbar">
        <div className="topbar-left">
          <button className="icon-btn mobile-menu-btn" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu size={21} /></button>
          <div className="breadcrumb"><span>Workspace</span><ChevronRight size={14} /><strong>{pageTitle}</strong></div>
        </div>
        <div className="topbar-actions">
          <button className="public-site-btn" onClick={onSignOut}><ArrowRight size={14} /> Public site</button>
          <label className="global-search">
            <Search size={17} />
            <input ref={searchRef} value={query} onChange={event => onQueryChange(event.target.value)} placeholder="Search anything..." aria-label="Search workspace (press Ctrl+K)" />
            <kbd className="search-kbd" aria-hidden="true">Ctrl K</kbd>
          </label>
          <button className="icon-btn notification-btn" onClick={() => setShowNotifications(!showNotifications)} aria-label={`Notifications, ${unreadCount} unread`} aria-haspopup="dialog" aria-expanded={showNotifications}>
            <Bell size={19} />
            {unreadCount > 0 && <b className="notif-badge">{unreadCount}</b>}
          </button>
          <div className="top-divider" />
          <div className={`user-menu ${showUserMenu ? "open" : ""}`} ref={userMenuRef}>
            <button className="top-user" onClick={() => setShowUserMenu(!showUserMenu)} aria-haspopup="menu" aria-expanded={showUserMenu} aria-label="Account menu">
              <div className="profile-avatar small">{initials}</div>
              <div className="top-user-copy"><strong>{displayName}</strong><span>{role}</span></div>
              <ChevronDown size={15} className="user-caret" />
            </button>
            {showUserMenu && <div className="user-dropdown" role="menu">
              <div className="user-dropdown-head">
                <strong>{displayName}</strong>
                <span>{userEmail || "Signed in"}</span>
              </div>
              <button role="menuitem" onClick={() => { setShowUserMenu(false); onNavigate("profile"); }}><Users size={16} /> My profile</button>
              <button role="menuitem" onClick={() => { setShowUserMenu(false); onNavigate("settings"); }}><Settings size={16} /> Settings</button>
              <button role="menuitem" onClick={() => { setShowUserMenu(false); onNavigate("help"); }}><CircleHelp size={16} /> Help & support</button>
              <div className="user-dropdown-divider" />
              <button role="menuitem" className="danger" onClick={() => { setShowUserMenu(false); onSignOut(); }}><LogOut size={16} /> Sign out</button>
            </div>}
          </div>
        </div>
        {showNotifications && <div className="notification-popover" role="dialog" aria-label="Notifications">
          <div className="popover-head">
            <strong>Notifications{unreadCount > 0 ? ` · ${unreadCount} new` : ""}</strong>
            <div className="popover-head-actions">
              {unreadCount > 0 && <button className="text-btn" onClick={markAllRead}>Mark all read</button>}
              <button onClick={() => setShowNotifications(false)} aria-label="Close notifications"><X size={16} /></button>
            </div>
          </div>
          {notifications.length === 0
            ? <p className="notification-empty">{notificationsQuery.isLoading ? "Loading notifications…" : USE_REMOTE_API ? "You're all caught up." : "Sign in to the server to receive notifications."}</p>
            : notifications.slice(0, 8).map(note => <div
                className={`notification-item ${note.isRead ? "" : "unread"}`}
                key={note.id}
                role="button"
                tabIndex={0}
                onClick={() => openNotification(note)}
                onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openNotification(note); } }}
              >
                <span className={`notice-icon ${notificationTone(note.category)}`}>{notificationIcon(note.category)}</span>
                <div><strong>{note.title}</strong><p>{note.message}</p><small>{timeAgo(note.createdAt)}{note.isRead ? "" : " · Unread"}</small></div>
              </div>)}
          <button className="popover-footer" onClick={() => { setShowNotifications(false); onNavigate("announcements"); }}>View announcements <ArrowRight size={14} /></button>
        </div>}
      </header>

      <div className="content-wrap">
        <div className="page-heading">
          <div><div className="eyebrow">DILLA UNIVERSITY · DISTANCE EDUCATION</div><h1>{pageTitle}</h1><p>{subtitle}</p></div>
          <div className="heading-actions">
            <span className="date-chip"><CalendarDays size={15} /> Academic year 2025/26</span>
            {page === "students" && <button className="primary-btn" onClick={onAddStudent}><Plus size={17} /> Add student</button>}
          </div>
        </div>
        {children}
      </div>
      <footer className="app-footer"><span>© 2026 DU-DEMS · Distance Education Management System</span><span>Made for connected learning <Sparkles size={13} /></span></footer>
    </main>
  </div>;
}
