"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LogoutButton } from "@/features/auth/ui/logout-button";
import { Brand } from "./brand";
import {
  CategoriesIcon,
  CloseIcon,
  IngredientsIcon,
  MenuIcon,
  OverviewIcon,
  ProductsIcon,
  SecurityIcon,
} from "./admin-icons";
import {
  ADMIN_ACCOUNT_NAVIGATION_ITEMS,
  ADMIN_NAVIGATION_ITEMS,
  isAdminNavigationItemActive,
  type AdminNavigationItem,
} from "./admin-navigation";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

export function AdminNavigationPanel() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const drawerRef = useRef<HTMLElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const desktopQuery = window.matchMedia("(min-width: 56rem)");

    function handleDesktopChange(event: MediaQueryListEvent) {
      if (event.matches) {
        setMobileOpen(false);
      }
    }

    desktopQuery.addEventListener("change", handleDesktopChange);
    return () => desktopQuery.removeEventListener("change", handleDesktopChange);
  }, []);

  useEffect(() => {
    if (!mobileOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    const trigger = triggerRef.current;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    function handleDocumentKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileOpen(false);
        return;
      }

      if (event.key !== "Tab") {
        return;
      }

      const drawer = drawerRef.current;
      if (!drawer) {
        return;
      }

      const focusable = Array.from(drawer.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (element) => element.getAttribute("aria-hidden") !== "true",
      );
      const first = focusable[0];
      const last = focusable.at(-1);

      if (!first || !last) {
        event.preventDefault();
        return;
      }

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleDocumentKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleDocumentKeyDown);
      trigger?.focus();
    };
  }, [mobileOpen]);

  function closeMobileNavigation() {
    setMobileOpen(false);
  }

  return (
    <>
      <div className="nash-mobile-bar">
        <Brand compact />
        <button
          ref={triggerRef}
          type="button"
          className="nash-icon-button"
          aria-label="Open navigation"
          aria-expanded={mobileOpen}
          aria-controls="admin-navigation-drawer"
          onClick={() => setMobileOpen(true)}
        >
          <MenuIcon />
        </button>
      </div>

      <button
        type="button"
        className="nash-mobile-overlay"
        data-open={mobileOpen ? "true" : "false"}
        aria-label="Close navigation"
        aria-hidden="true"
        tabIndex={-1}
        onClick={closeMobileNavigation}
      />

      <aside
        ref={drawerRef}
        id="admin-navigation-drawer"
        className="nash-sidebar"
        data-open={mobileOpen ? "true" : "false"}
        role={mobileOpen ? "dialog" : undefined}
        aria-modal={mobileOpen ? true : undefined}
        aria-label="Admin navigation"
      >
        <div className="nash-sidebar__brand-row">
          <Brand />
          <button
            ref={closeRef}
            type="button"
            className="nash-icon-button nash-sidebar__close"
            aria-label="Close navigation"
            onClick={closeMobileNavigation}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="nash-sidebar__section">
          <p className="nash-sidebar__section-label">Management</p>
          <nav aria-label="Primary navigation">
            <ul className="nash-nav-list">
              {ADMIN_NAVIGATION_ITEMS.map((item) => (
                <li key={item.href}>
                  <AdminNavigationLink
                    item={item}
                    active={isAdminNavigationItemActive(pathname, item.href)}
                    onNavigate={closeMobileNavigation}
                  />
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="nash-sidebar__footer">
          <p className="nash-sidebar__section-label">Account</p>
          <nav aria-label="Account navigation">
            <ul className="nash-nav-list">
              {ADMIN_ACCOUNT_NAVIGATION_ITEMS.map((item) => (
                <li key={item.href}>
                  <AdminNavigationLink
                    item={item}
                    active={isAdminNavigationItemActive(pathname, item.href)}
                    onNavigate={closeMobileNavigation}
                  />
                </li>
              ))}
            </ul>
          </nav>
          <LogoutButton />
        </div>
      </aside>
    </>
  );
}

interface AdminNavigationLinkProps {
  readonly item: AdminNavigationItem;
  readonly active: boolean;
  readonly onNavigate: () => void;
}

function AdminNavigationLink({ item, active, onNavigate }: AdminNavigationLinkProps) {
  return (
    <Link
      href={item.href}
      className="nash-nav-link"
      data-active={active ? "true" : "false"}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
    >
      <span className="nash-nav-link__icon" aria-hidden="true">
        <NavigationIcon item={item} />
      </span>
      <span>{item.label}</span>
    </Link>
  );
}

function NavigationIcon({ item }: { readonly item: AdminNavigationItem }) {
  switch (item.icon) {
    case "overview":
      return <OverviewIcon />;
    case "products":
      return <ProductsIcon />;
    case "categories":
      return <CategoriesIcon />;
    case "ingredients":
      return <IngredientsIcon />;
    case "security":
      return <SecurityIcon />;
  }
}
