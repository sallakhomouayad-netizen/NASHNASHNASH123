export type AdminNavigationIcon =
  | "overview"
  | "products"
  | "categories"
  | "ingredients"
  | "security";

export interface AdminNavigationItem {
  readonly label: string;
  readonly href: string;
  readonly icon: AdminNavigationIcon;
}

/** Catalogue management destinations, rendered as the primary navigation group. */
export const ADMIN_NAVIGATION_ITEMS: readonly AdminNavigationItem[] = [
  { label: "Overview", href: "/admin", icon: "overview" },
  { label: "Products", href: "/admin/products", icon: "products" },
  { label: "Categories", href: "/admin/categories", icon: "categories" },
  { label: "Ingredients", href: "/admin/ingredients", icon: "ingredients" },
] as const;

/**
 * Account destinations live in their own group at the foot of the sidebar so
 * session-affecting actions are never mixed in with catalogue navigation.
 */
export const ADMIN_ACCOUNT_NAVIGATION_ITEMS: readonly AdminNavigationItem[] = [
  { label: "Account & Security", href: "/admin/security", icon: "security" },
] as const;

export function isAdminNavigationItemActive(pathname: string, href: string): boolean {
  const currentPath = normalizePathname(pathname);
  const targetPath = normalizePathname(href);

  if (targetPath === "/admin") {
    return currentPath === targetPath;
  }

  return currentPath === targetPath || currentPath.startsWith(`${targetPath}/`);
}

function normalizePathname(value: string): string {
  if (value.length > 1 && value.endsWith("/")) {
    return value.replace(/\/+$/u, "");
  }

  return value || "/";
}
