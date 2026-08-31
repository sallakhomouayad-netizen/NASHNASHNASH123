import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const projectRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const fromRoot = (...segments) => join(projectRoot, ...segments);
const read = (...segments) => readFileSync(fromRoot(...segments), "utf8");

function collectFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? collectFiles(path) : [path];
  });
}

function sourceUnder(...segments) {
  return collectFiles(fromRoot(...segments))
    .filter((path) => /\.(?:ts|tsx)$/u.test(path))
    .map((path) => readFileSync(path, "utf8"))
    .join("\n");
}

function aggregateSourceHash(paths, ignoredRelativePaths = new Set()) {
  const files = paths
    .flatMap((path) => collectFiles(fromRoot(path)))
    .filter((path) => !ignoredRelativePaths.has(relative(projectRoot, path).replaceAll("\\", "/")))
    .map((path) => ({
      path,
      relativePath: relative(projectRoot, path).replaceAll("\\", "/"),
    }))
    .sort((left, right) =>
      left.relativePath < right.relativePath
        ? -1
        : left.relativePath > right.relativePath
          ? 1
          : 0,
    );
  const hash = createHash("sha256");

  for (const file of files) {
    hash.update(file.relativePath);
    hash.update("\0");
    hash.update(readFileSync(file.path));
    hash.update("\0");
  }

  return hash.digest("hex");
}

test("production Public page performs the server-side Phase 4 composition", () => {
  const page = read("src/app/(site)/page.tsx");
  assert.match(page, /dynamic = "force-dynamic"/u);
  assert.match(page, /resolvePublicMenuApiBaseUrl/u);
  assert.match(page, /createPublicMenuServerApi/u);
  assert.match(page, /loadPublicMenuSnapshot\(api, "en"\)/u);
  assert.match(page, /createPublicMenuPresentation/u);
  assert.doesNotMatch(page, /fetch\s*\(/u);
});

test("production Public source has no reachable hardcoded catalogue import", () => {
  const production = [
    read("src/app/(site)/page.tsx"),
    sourceUnder("src/components/menu"),
    sourceUnder("src/components/icons"),
    sourceUnder("src/components/intro"),
  ].join("\n");
  assert.doesNotMatch(production, /@\/lib\/menu-data|from ["'][^"']*menu-data/u);
  assert.doesNotMatch(production, /INITIAL_CATEGORY_ID/u);
});

test("no Product placeholder asset is referenced by production Public source", () => {
  const production = [
    read("src/app/(site)/page.tsx"),
    sourceUnder("src/components/menu"),
    sourceUnder("src/components/icons"),
    sourceUnder("src/features/public-menu"),
  ].join("\n");
  assert.doesNotMatch(production, /\/products\/[^"']+\.svg/u);
});

test("Public runtime has no frontend catalogue proxy or general proxy", () => {
  assert.equal(existsSync(fromRoot("src/app/api/menu")), false);
  assert.equal(existsSync(fromRoot("src/app/api/backend")), false);
  assert.equal(existsSync(fromRoot("src/app/api/proxy")), false);
});


test("Admin, Portal and auth ownership remains byte-identical outside authorized files", () => {
  // Files the owner has authorized a later phase to change. Everything else
  // under the Admin, Portal and auth roots stays frozen byte for byte.
  const authorizedFiles = new Set([
    // Phase 6 Category SVG support.
    "src/features/categories/model/category-image.ts",
    "src/features/categories/ui/category-form.tsx",
    // Products table presentation remediation.
    "src/features/products/model/product-ingredient-summary.ts",
    "src/features/products/ui/product-ingredient-cell.tsx",
    "src/features/products/ui/product-list-screen.tsx",
  ]);

  assert.equal(
    aggregateSourceHash([
      "src/app/(portal)",
      "src/app/api/auth",
      "src/features/auth",
      "src/features/dashboard",
      "src/features/products",
      "src/features/categories",
      "src/features/ingredients",
      "src/features/security",
      "src/lib/auth",
      "src/lib/api",
      "src/components/shell",
      "src/components/ui",
    ], authorizedFiles),
    "5a8a8d5dd908fbe9861393b5d3963c6f536acc6c230786d23ce9b147c9e2cc0c",
  );
});

test("auth relay remains exactly five fixed handlers", () => {
  const relayRoot = fromRoot("src/app/api/auth");
  const routes = collectFiles(relayRoot)
    .filter((path) => path.endsWith("route.ts"))
    .map((path) => relative(relayRoot, path).replaceAll("\\", "/"))
    .sort();

  assert.deepEqual(routes, [
    "login/route.ts",
    "logout-all/route.ts",
    "logout/route.ts",
    "password/change/route.ts",
    "refresh/route.ts",
  ]);
  assert.equal(routes.some((path) => path.includes("[") || path.includes("...")), false);
});

test("Public page and client UI do not depend on Admin authentication", () => {
  const publicSource = [
    read("src/app/(site)/page.tsx"),
    sourceUnder("src/components/menu"),
    sourceUnder("src/features/public-menu"),
  ].join("\n");
  assert.doesNotMatch(
    publicSource,
    /AuthProvider|ProtectedAuthGate|AdminShell|\/api\/auth\/refresh|Authorization/u,
  );
  assert.match(read("src/features/public-menu/api/public-menu-api.ts"), /credentials:\s*"omit"/u);
});

test("server environment resolution is not imported by a client module", () => {
  const clientFiles = collectFiles(fromRoot("src"))
    .filter((path) => /\.(?:ts|tsx)$/u.test(path))
    .filter((path) => /^\s*["']use client["'];/u.test(readFileSync(path, "utf8")));

  for (const path of clientFiles) {
    const source = readFileSync(path, "utf8");
    assert.doesNotMatch(source, /public-menu-runtime-config|public-menu-server-api/u);
  }
});

test("MenuProvider uses numeric identity and contains no legacy magic Category", () => {
  const context = read("src/components/menu/menu-context.tsx");
  assert.match(context, /activeCategory:\s*number \| null/u);
  assert.match(context, /useState<number \| null>/u);
  assert.match(context, /new Map<number, HTMLElement>/u);
  assert.doesNotMatch(
    context,
    /@\/lib\/types|\bCategoryId\b|"cookie"|parseInt\(|Number\(/u,
  );
});

test("Category navigator preserves 0..N behavior without record duplication", () => {
  const navigator = read("src/components/menu/CategoryNavigator.tsx");
  assert.match(navigator, /canRotateCategoryFan/u);
  assert.match(navigator, /categories\.map/u);
  assert.match(
    navigator,
    /CategoryIcon name=\{category\.name\} image=\{category\.image\}/u,
  );
  assert.doesNotMatch(navigator, /\.concat\(|Array\([^)]*5|clone/u);
});

test("valid empty and per-Category empty states remain distinct from errors", () => {
  const catalogue = read("src/components/menu/ProductCatalog.tsx");
  const states = read("src/components/menu/PublicMenuState.tsx");
  assert.match(catalogue, /PublicMenuGlobalEmptyState/u);
  assert.match(catalogue, /PublicMenuCategoryEmptyState/u);
  assert.match(states, /No products are available in this category yet\./u);
  assert.match(states, /PublicMenuErrorState/u);
  assert.match(states, /<form action="\/" method="get"/u);
  assert.match(states, /role="alert"/u);
});

test("backend failures never import or render the hardcoded catalogue", () => {
  const page = read("src/app/(site)/page.tsx");
  assert.match(
    page,
    /let presentation:[\s\S]*\| null =\s*null;/u,
  );
  assert.match(page, /catch \{/u);
  assert.match(page, /catch \{[\s\S]*presentation = null;/u);
  assert.match(
    page,
    /return <PublicMenuExperience presentation=\{presentation\} \/>;/u,
  );
  assert.doesNotMatch(page, /menu-data|fallback.*products|INITIAL_CATEGORY_ID/iu);
});

test("Product images use managed URLs and stable branded fallback", () => {
  const wrapper = read("src/components/menu/PublicProductImage.tsx");
  assert.match(wrapper, /isAbsoluteHttpUrl/u);
  assert.match(wrapper, /data-public-product-image-fallback/u);
  assert.match(wrapper, /unoptimized/u);
  assert.match(wrapper, /loader=\{passthroughImageLoader\}/u);
  assert.match(wrapper, /onError/u);
  assert.doesNotMatch(wrapper, /["']\/products\/[^"']+\.svg/u);
});

test("Category artwork prioritizes remote media then known and generic fallback", () => {
  const icon = read("src/components/icons/CategoryIcon.tsx");
  assert.match(icon, /isAbsoluteHttpUrl/u);
  assert.match(icon, /safeRemote/u);
  assert.match(icon, /resolveKnownCategoryArtwork/u);
  assert.match(icon, /data-generic-category-artwork/u);
  assert.match(icon, /loader=\{passthroughImageLoader\}/u);
  assert.match(icon, /unoptimized/u);
  assert.match(icon, /onError/u);
  assert.match(icon, /image !== null/u);
});

test("all production price formatting uses exact decimal-string formatter", () => {
  const menu = sourceUnder("src/components/menu");
  assert.match(menu, /formatPublicMenuPrice/u);
  assert.doesNotMatch(
    menu,
    /parseFloat\(product\.price\)|Number\(product\.price\)|\+product\.price/u,
  );
  assert.doesNotMatch(menu, /@\/lib\/format/u);
});

test("Product details remain in-memory and do not request a detail endpoint", () => {
  const details = [
    read("src/components/menu/ProductDetails.tsx"),
    read("src/components/menu/ProductDetailsDesktop.tsx"),
    read("src/components/menu/ProductDetailsMobile.tsx"),
  ].join("\n");
  assert.doesNotMatch(details, /fetch\s*\(|getPublicProduct|\/api\/menu\/products/u);
  assert.match(read("src/components/menu/menu-context.tsx"), /products\.find/u);
});

test("dynamic JSON-LD uses the same presentation arrays and preserves script escaping", () => {
  const experience = read("src/components/menu/PublicMenuExperience.tsx");
  const component = read("src/components/menu/MenuJsonLd.tsx");
  const builder = read("src/features/public-menu/presentation/menu-json-ld.ts");
  assert.match(experience, /MenuJsonLd categories=\{categories\} products=\{products\}/u);
  assert.match(component, /createPublicMenuJsonLd/u);
  assert.match(builder, /priceCurrency:\s*"SYP"/u);
  assert.match(builder, /replace\(\/<\/gu, "\\\\u003c"\)/u);
  assert.doesNotMatch(component, /menu-data/u);
});

test("site metadata remains brand-level rather than enumerating legacy catalogue content", () => {
  const layout = read("src/app/(site)/layout.tsx");
  assert.match(layout, /Browse the current Nash Artisanal Bakery menu\./u);
  assert.doesNotMatch(layout, /cookies, croissants|cupcakes|cold-brewed ice teas/iu);
});
