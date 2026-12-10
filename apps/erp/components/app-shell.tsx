"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
  ChevronRight,
  CircleHelp,
  Loader2,
  LogOut,
  Menu,
  PanelLeft,
  Search,
  ShieldOff,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { SessionExpiryNotice } from "@/components/session-expiry-notice";
import { ConfirmHost, Toaster } from "@altrex/ui";
import { ThemeDropdown } from "@/components/theme-dropdown";
import {
  NavChildItem,
  type NavParentItem,
  NavSubGroup,
  navigationConfig,
} from "@/config/navigation";
import { seedModeEnabled } from "@/config/seed-mode";
import { PageRequirements } from "@/features/guide/components/PageRequirements";
import { apiClient } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { canAccessRoute } from "@/lib/auth/access";
import { getPermissionSet } from "@/lib/auth/permissions";
import { BrandLogo } from "@/components/brand-logo";
import { clearToken } from "@/lib/auth/token";
import { useSessionStore } from "@/stores/session-store";
import { useUiStore } from "@/stores/ui-store";

// Every link in the navigation, flattened once.
const allNavHrefs: string[] = navigationConfig.flatMap((parent) => [
  ...(parent.href ? [parent.href] : []),
  ...(parent.children?.map((c) => c.href) ?? []),
  ...(parent.subGroups?.flatMap((sg) => sg.items.map((i) => i.href)) ?? []),
]);

const MOBILE_QUERY = "(max-width: 768px)";

/** The single most specific nav link for a path, so only one item is ever active
 *  (e.g. /sales/invoices highlights Invoices, not also Sales Overview). */
function activeNavHref(pathname: string): string | undefined {
  let best: string | undefined;
  for (const href of allNavHrefs) {
    const matches =
      pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
    if (matches && (!best || href.length > best.length)) best = href;
  }
  return best;
}

function isRouteActive(activeHref: string | undefined, href: string) {
  return activeHref === href;
}

function isParentActive(activeHref: string | undefined, parent: NavParentItem) {
  if (!activeHref) return false;
  if (parent.href) return parent.href === activeHref;
  if (parent.children) {
    return parent.children.some((child) => child.href === activeHref);
  }
  if (parent.subGroups) {
    return parent.subGroups.some((sg) =>
      sg.items.some((child) => child.href === activeHref),
    );
  }
  return false;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const collapsedPreference = useUiStore((state) => state.sidebarCollapsed);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);
  const [isMobile, setIsMobile] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  // On phones the sidebar is a drawer and always shows labels.
  const collapsed = collapsedPreference && !isMobile;
  const activeHref = useMemo(() => activeNavHref(pathname), [pathname]);

  useEffect(() => {
    const media = window.matchMedia(MOBILE_QUERY);
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  // Close the mobile drawer after navigating.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs on route change
  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileNavOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileNavOpen]);

  const handleMenuButton = () => {
    if (isMobile) setMobileNavOpen((open) => !open);
    else toggleSidebar();
  };
  const setSession = useSessionStore((state) => state.setSession);
  const session = useSessionStore((state) => state.session);

  const [loggingOut, setLoggingOut] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFlyout, setActiveFlyout] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Focus menu search input on Cmd+K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        const target = event.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === "INPUT" ||
            target.tagName === "TEXTAREA" ||
            target.tagName === "SELECT" ||
            target.isContentEditable)
        ) {
          if (target === searchInputRef.current) {
            event.preventDefault();
            searchInputRef.current?.select();
          }
          return;
        }

        event.preventDefault();
        if (isMobile) {
          setMobileNavOpen(true);
        } else if (collapsed) {
          toggleSidebar();
        }
        setTimeout(() => {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        }, 0);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [collapsed, isMobile, toggleSidebar]);

  // Close flyout on Escape key press
  useEffect(() => {
    if (!activeFlyout) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveFlyout(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeFlyout]);

  // Auto-expand the parent that contains the active route on pathname change
  useEffect(() => {
    for (const parent of navigationConfig) {
      if (isParentActive(activeHref, parent)) {
        setOpenGroups((prev) => ({ ...prev, [parent.id]: true }));
      }
    }
  }, [activeHref]);

  const toggleGroup = (groupId: string) => {
    setOpenGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      // No backend logout endpoint — JWT is stateless.
      // Clear client-side token and session; redirect to login.
      clearToken();
      setSession(null);
      queryClient.clear();
    } catch (error) {
      console.error("Logout cleanup failed:", error);
    } finally {
      window.location.href = "/login?logout=1";
    }
  };

  // Cache permission set via WeakMap in getPermissionSet to avoid repeated O(N) permission normalizations.
  const permissionSet = useMemo(
    () => (session ? getPermissionSet(session.permissions) : null),
    [session],
  );

  // Pages are shown only when the user holds a permission in their module
  // (see lib/auth/access.ts). Until the session is known, nothing is hidden.
  const canOpen = useCallback(
    (href?: string) => {
      if (!href || !permissionSet) return true;
      return canAccessRoute(href, {
        permissions: permissionSet,
        isSuperAdmin: Boolean(session?.isSuperAdmin),
      });
    },
    [permissionSet, session?.isSuperAdmin],
  );
  const hasPermission = useCallback(
    (permKey?: string) => {
      if (!permKey || !permissionSet || session?.isSuperAdmin) return true;
      return (
        permissionSet.has(permKey) ||
        permissionSet.has("*") ||
        permissionSet.has("all")
      );
    },
    [permissionSet, session?.isSuperAdmin],
  );
  const pageAllowed = canOpen(pathname);

  // Filtered navigation based on permissions and search query
  const filteredNav = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    return navigationConfig
      .filter(
        (parent) =>
          hasPermission(parent.permission) &&
          (!parent.href || canOpen(parent.href)),
      )
      .map((parent) => {
        if (parent.href) {
          const matches =
            !q ||
            parent.label.toLowerCase().includes(q) ||
            parent.id.toLowerCase().includes(q);
          return matches ? parent : null;
        }

        if (parent.children) {
          const visibleChildren = parent.children.filter(
            (c) =>
              hasPermission(c.permission) &&
              canOpen(c.href) &&
              (!q ||
                c.label.toLowerCase().includes(q) ||
                parent.label.toLowerCase().includes(q)),
          );
          if (!q && visibleChildren.length === 0) return null;
          if (q && visibleChildren.length === 0) return null;
          return { ...parent, children: visibleChildren };
        }

        if (parent.subGroups) {
          const visibleSubGroups = parent.subGroups
            .map((sg) => {
              const visibleItems = sg.items.filter(
                (item) =>
                  hasPermission(item.permission) &&
                  canOpen(item.href) &&
                  (!q ||
                    item.label.toLowerCase().includes(q) ||
                    sg.title.toLowerCase().includes(q) ||
                    parent.label.toLowerCase().includes(q)),
              );
              return { ...sg, items: visibleItems };
            })
            .filter((sg) => sg.items.length > 0);

          if (visibleSubGroups.length === 0) return null;
          return { ...parent, subGroups: visibleSubGroups };
        }

        return parent;
      })
      .filter(Boolean) as NavParentItem[];
  }, [searchQuery, hasPermission, canOpen]);

  return (
    <div
      className={`altrex-shell ${collapsed ? "altrex-shell-collapsed" : ""} ${
        mobileNavOpen ? "altrex-shell-mobile-open" : ""
      }`}
    >
      {mobileNavOpen && (
        <button
          type="button"
          className="altrex-sidebar-backdrop"
          aria-label="Close menu"
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <aside className="altrex-sidebar" id="altrex-sidebar">
        {/* Brand bar */}
        <div className="altrex-brand">
          <BrandLogo compact={collapsed} />
          {collapsed ? null : <span className="altrex-brand-erp">ERP</span>}
        </div>

        {/* Sidebar Scrollable Nav */}
        <div className="altrex-sidebar-nav">
          {/* Quick Search Bar (when expanded) */}
          {!collapsed && (
            <div className="altrex-nav-search-wrap">
              <Search className="altrex-nav-search-icon" size={14} />
              <input
                ref={searchInputRef}
                type="text"
                className="altrex-nav-search-input"
                placeholder="Search menu..."
                aria-label="Search navigation menu (Press ⌘K or Ctrl+K)"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    if (searchQuery) {
                      setSearchQuery("");
                    } else {
                      e.currentTarget.blur();
                    }
                  }
                }}
              />
              {!searchQuery && <kbd className="altrex-nav-search-kbd">⌘K</kbd>}
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  style={{
                    position: "absolute",
                    right: 8,
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    color: "var(--altrex-muted)",
                    padding: 2,
                  }}
                  aria-label="Clear search"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          )}

          {/* Navigation Items */}
          <nav aria-label="Primary navigation">
            {filteredNav.map((parent) => {
              const Icon = parent.icon;
              const isDirectLink = Boolean(parent.href);
              const parentActive = isParentActive(activeHref, parent);
              const isExpanded = Boolean(openGroups[parent.id] || searchQuery);

              // Standalone direct link (e.g. Dashboard)
              if (isDirectLink && parent.href) {
                const active = isRouteActive(activeHref, parent.href);
                return (
                  <Link
                    key={parent.id}
                    href={parent.href}
                    className={`altrex-nav-parent-btn ${
                      active
                        ? "altrex-nav-parent-active altrex-nav-child-active"
                        : ""
                    }`}
                    title={collapsed ? parent.label : undefined}
                  >
                    <Icon size={18} style={{ flexShrink: 0 }} />
                    {collapsed ? null : <span>{parent.label}</span>}
                  </Link>
                );
              }

              // Collapsed Mode (Icon only with Flyout Popover)
              if (collapsed) {
                const isOpenFlyout = activeFlyout === parent.id;
                return (
                  <div
                    key={parent.id}
                    className="altrex-nav-collapsed-wrapper"
                    onMouseEnter={() => setActiveFlyout(parent.id)}
                    onMouseLeave={() => setActiveFlyout(null)}
                    onFocus={() => setActiveFlyout(parent.id)}
                    onBlur={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                        setActiveFlyout(null);
                      }
                    }}
                  >
                    <button
                      type="button"
                      className={`altrex-nav-parent-btn ${
                        parentActive ? "altrex-nav-parent-active" : ""
                      }`}
                      aria-label={parent.label}
                      aria-haspopup="true"
                      aria-expanded={isOpenFlyout}
                      aria-controls={`flyout-menu-${parent.id}`}
                      title={parent.label}
                      onClick={() => {
                        toggleSidebar();
                        setOpenGroups((prev) => ({
                          ...prev,
                          [parent.id]: true,
                        }));
                        setActiveFlyout(null);
                      }}
                    >
                      <Icon size={18} style={{ flexShrink: 0 }} />
                    </button>

                    {/* Collapsed Flyout Popover */}
                    {isOpenFlyout && (
                      <div
                        id={`flyout-menu-${parent.id}`}
                        className="altrex-nav-flyout"
                        role="menu"
                        aria-label={parent.label}
                      >
                        <div
                          className="altrex-nav-flyout-header"
                          role="presentation"
                        >
                          {parent.label}
                        </div>

                        {parent.children?.map((child) => {
                          const ChildIcon = child.icon;
                          const childActive = isRouteActive(
                            pathname,
                            child.href,
                          );
                          return (
                            <Link
                              key={child.id}
                              href={child.href}
                              role="menuitem"
                              onClick={() => setActiveFlyout(null)}
                              className={`altrex-nav-child-link ${
                                childActive ? "altrex-nav-child-active" : ""
                              }`}
                            >
                              {ChildIcon && <ChildIcon size={14} />}
                              <span>{child.label}</span>
                              {child.badge && (
                                <span className="altrex-nav-badge">
                                  {child.badge}
                                </span>
                              )}
                            </Link>
                          );
                        })}

                        {parent.subGroups?.map((sg) => (
                          <div
                            key={sg.id}
                            className="altrex-nav-subgroup"
                            role="group"
                            aria-label={sg.title}
                          >
                            <span className="altrex-nav-subgroup-title">
                              {sg.title}
                            </span>
                            {sg.items.map((child) => {
                              const ChildIcon = child.icon;
                              const childActive = isRouteActive(
                                pathname,
                                child.href,
                              );
                              return (
                                <Link
                                  key={child.id}
                                  href={child.href}
                                  role="menuitem"
                                  onClick={() => setActiveFlyout(null)}
                                  className={`altrex-nav-child-link ${
                                    childActive ? "altrex-nav-child-active" : ""
                                  }`}
                                >
                                  {ChildIcon && <ChildIcon size={14} />}
                                  <span>{child.label}</span>
                                </Link>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              }

              // Expanded Mode (Accordion with Children / SubGroups)
              return (
                <div key={parent.id} className="altrex-nav-group">
                  <button
                    type="button"
                    className={`altrex-nav-parent-btn ${
                      parentActive ? "altrex-nav-parent-active" : ""
                    } ${isExpanded ? "altrex-nav-parent-open" : ""}`}
                    onClick={() => toggleGroup(parent.id)}
                    aria-expanded={isExpanded}
                  >
                    <Icon size={18} style={{ flexShrink: 0 }} />
                    <span>{parent.label}</span>
                    <ChevronRight
                      size={15}
                      className={`altrex-nav-chevron ${
                        isExpanded ? "altrex-nav-chevron-rotated" : ""
                      }`}
                    />
                  </button>

                  {/* Accordion Body */}
                  {isExpanded && (
                    <div className="altrex-nav-children">
                      {/* Standard direct children */}
                      {parent.children?.map((child) => {
                        const ChildIcon = child.icon;
                        const childActive = isRouteActive(
                          activeHref,
                          child.href,
                        );
                        return (
                          <Link
                            key={child.id}
                            href={child.href}
                            className={`altrex-nav-child-link ${
                              childActive ? "altrex-nav-child-active" : ""
                            }`}
                          >
                            {ChildIcon && (
                              <ChildIcon size={14} style={{ flexShrink: 0 }} />
                            )}
                            <span
                              style={{
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {child.label}
                            </span>
                            {child.badge && (
                              <span className="altrex-nav-badge">
                                {child.badge}
                              </span>
                            )}
                          </Link>
                        );
                      })}

                      {/* Sub-grouped children (e.g. inside Masters) */}
                      {parent.subGroups?.map((sg) => (
                        <div key={sg.id} className="altrex-nav-subgroup">
                          <span className="altrex-nav-subgroup-title">
                            {sg.title}
                          </span>
                          {sg.items.map((child) => {
                            const ChildIcon = child.icon;
                            const childActive = isRouteActive(
                              activeHref,
                              child.href,
                            );
                            return (
                              <Link
                                key={child.id}
                                href={child.href}
                                className={`altrex-nav-child-link ${
                                  childActive ? "altrex-nav-child-active" : ""
                                }`}
                              >
                                {ChildIcon && (
                                  <ChildIcon
                                    size={14}
                                    style={{ flexShrink: 0 }}
                                  />
                                )}
                                <span
                                  style={{
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  {child.label}
                                </span>
                              </Link>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="altrex-main">
        <header className="altrex-topbar">
          <button
            type="button"
            className="altrex-icon-button"
            aria-label={isMobile ? "Open menu" : "Toggle sidebar"}
            aria-controls="altrex-sidebar"
            aria-expanded={isMobile ? mobileNavOpen : !collapsed}
            onClick={handleMenuButton}
          >
            {isMobile || collapsed ? (
              <Menu size={20} />
            ) : (
              <PanelLeft size={20} />
            )}
          </button>

          <span className="altrex-topbar-title">
            {session?.company?.name?.trim() || "Enterprise Operations"}
          </span>

          {seedModeEnabled && (
            <span
              role="status"
              className="altrex-demo-badge"
              style={{
                borderRadius: 999,
                padding: "4px 10px",
                color: "#854d0e",
                background: "#fef3c7",
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              Demo data · read only
            </span>
          )}

          <div className="altrex-topbar-end">
            <Link
              href="/guide"
              className="altrex-icon-button"
              aria-label="User guide"
              title="User guide"
              aria-current={pathname === "/guide" ? "page" : undefined}
            >
              <CircleHelp size={20} />
            </Link>
            <ThemeDropdown />

            <button
              type="button"
              id="topbar-logout"
              className="altrex-icon-button"
              aria-label={loggingOut ? "Signing out..." : "Sign out"}
              aria-busy={loggingOut}
              title={loggingOut ? "Signing out..." : "Sign out"}
              onClick={handleLogout}
              disabled={loggingOut}
            >
              {loggingOut ? (
                <Loader2 className="animate-spin" size={19} />
              ) : (
                <LogOut size={19} />
              )}
            </button>
          </div>
        </header>

        <main className="altrex-content">
          <SessionExpiryNotice />
          <ConfirmHost />
          <Toaster />
          <PageRequirements />
          {pageAllowed ? children : <NoAccess />}
        </main>
      </div>
    </div>
  );
}

function NoAccess() {
  return (
    <section className="altrex-no-access" aria-labelledby="no-access-title">
      <ShieldOff size={28} aria-hidden="true" />
      <h1 id="no-access-title">You don&apos;t have access to this page</h1>
      <p>
        Your role does not include permission for this section. Ask your company
        admin to grant it under Administration → Roles &amp; Permissions.
      </p>
      <Link href="/" className="altrex-button altrex-button-primary">
        Go to dashboard
      </Link>
    </section>
  );
}
