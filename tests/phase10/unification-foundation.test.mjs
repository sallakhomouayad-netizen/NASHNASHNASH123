import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const projectRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const fromRoot = (...segments) => join(projectRoot, ...segments);
const read = (...segments) => readFileSync(fromRoot(...segments), "utf8");

function collectFiles(directory, skippedDirectories = new Set()) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory() && skippedDirectories.has(entry.name)) {
      return [];
    }

    const path = join(directory, entry.name);
    return entry.isDirectory() ? collectFiles(path, skippedDirectories) : [path];
  });
}

function sha256(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

test("two true root layouts exist without a shared top-level layout", () => {
  assert.equal(existsSync(fromRoot("src/app/layout.tsx")), false);
  assert.equal(existsSync(fromRoot("src/app/page.tsx")), false);
  assert.equal(existsSync(fromRoot("src/app/globals.css")), false);
  assert.equal(existsSync(fromRoot("src/app/(site)/layout.tsx")), true);
  assert.equal(existsSync(fromRoot("src/app/(portal)/layout.tsx")), true);
});

test("the Public root owns only Public font, metadata, CSS, and body policy", () => {
  const source = read("src/app/(site)/layout.tsx");
  assert.match(source, /Jost/);
  assert.match(source, /Playfair_Display/);
  assert.match(source, /@\/styles\/site\.css/);
  assert.match(source, /<html/);
  assert.match(source, /<body/);
  assert.doesNotMatch(source, /AuthProvider|ProtectedAuthGate|AdminShell|ToastProvider|Geist|admin\.css/);
});

test("the Portal root owns Admin CSS, Geist, and AuthProvider only", () => {
  const portal = read("src/app/(portal)/layout.tsx");
  const admin = read("src/app/(portal)/(admin)/layout.tsx");
  const login = read("src/app/(portal)/(auth)/login/page.tsx");

  assert.match(portal, /Geist/);
  assert.match(portal, /@\/styles\/admin\.css/);
  assert.match(portal, /AuthProvider/);
  assert.match(portal, /<html/);
  assert.match(portal, /<body/);
  assert.doesNotMatch(portal, /site\.css|Jost|Playfair_Display|ProtectedAuthGate|AdminShell|ToastProvider/);

  assert.match(admin, /ProtectedAuthGate/);
  assert.match(admin, /ToastProvider/);
  assert.match(admin, /AdminShell/);
  assert.doesNotMatch(login, /ProtectedAuthGate|AdminShell|ToastProvider/);
});

test("stable route-scoped not-found boundaries preserve document isolation", () => {
  const required = [
    "src/app/(site)/not-found.tsx",
    "src/app/(site)/[...unmatched]/page.tsx",
    "src/app/(portal)/(admin)/admin/not-found.tsx",
    "src/app/(portal)/(admin)/admin/[...unmatched]/page.tsx",
  ];

  for (const path of required) {
    assert.equal(existsSync(fromRoot(path)), true, `${path} must exist`);
  }

  assert.match(read("src/app/(site)/[...unmatched]/page.tsx"), /notFound\(\)/);
  assert.match(
    read("src/app/(portal)/(admin)/admin/[...unmatched]/page.tsx"),
    /notFound\(\)/,
  );
  assert.doesNotMatch(read("src/app/(site)/not-found.tsx"), /admin\.css|AdminShell|AuthProvider/);
  assert.doesNotMatch(read("src/app/(portal)/(admin)/admin/not-found.tsx"), /site\.css|Jost|Playfair/);
});

test("required Public, Login, and Admin pages retain their route ownership", () => {
  const required = [
    "src/app/(site)/page.tsx",
    "src/app/(portal)/(auth)/login/page.tsx",
    "src/app/(portal)/(admin)/admin/page.tsx",
    "src/app/(portal)/(admin)/admin/products/page.tsx",
    "src/app/(portal)/(admin)/admin/products/new/page.tsx",
    "src/app/(portal)/(admin)/admin/products/[id]/edit/page.tsx",
    "src/app/(portal)/(admin)/admin/categories/page.tsx",
    "src/app/(portal)/(admin)/admin/categories/new/page.tsx",
    "src/app/(portal)/(admin)/admin/categories/[id]/edit/page.tsx",
    "src/app/(portal)/(admin)/admin/ingredients/page.tsx",
    "src/app/(portal)/(admin)/admin/ingredients/new/page.tsx",
    "src/app/(portal)/(admin)/admin/ingredients/[id]/edit/page.tsx",
    "src/app/(portal)/(admin)/admin/security/page.tsx",
  ];

  for (const path of required) {
    assert.equal(existsSync(fromRoot(path)), true, `${path} must exist`);
  }
});

test("the auth relay remains exactly five fixed handlers with no catch-all proxy", () => {
  const relayRoot = fromRoot("src/app/api/auth");
  const handlers = collectFiles(relayRoot)
    .filter((path) => path.endsWith("route.ts"))
    .map((path) => relative(relayRoot, path).replaceAll("\\", "/"))
    .sort();

  assert.deepEqual(handlers, [
    "login/route.ts",
    "logout-all/route.ts",
    "logout/route.ts",
    "password/change/route.ts",
    "refresh/route.ts",
  ]);
  assert.equal(handlers.some((path) => path.includes("[") || path.includes("...")), false);
});

test("global CSS imports are isolated to their owning root documents", () => {
  const sourceFiles = collectFiles(fromRoot("src"))
    .filter((path) => /\.(?:ts|tsx)$/.test(path));
  const siteImporters = [];
  const adminImporters = [];

  for (const path of sourceFiles) {
    const source = readFileSync(path, "utf8");
    const relativePath = relative(projectRoot, path).replaceAll("\\", "/");
    if (source.includes("@/styles/site.css")) siteImporters.push(relativePath);
    if (source.includes("@/styles/admin.css")) adminImporters.push(relativePath);
  }

  assert.deepEqual(siteImporters, ["src/app/(site)/layout.tsx"]);
  assert.deepEqual(adminImporters, ["src/app/(portal)/layout.tsx"]);
});

test("Public runtime uses the isolated server catalogue boundary without Admin bootstrap", () => {
  const publicPaths = [
    fromRoot("src/app/(site)"),
    fromRoot("src/components/brand"),
    fromRoot("src/components/icons"),
    fromRoot("src/components/intro"),
    fromRoot("src/components/menu"),
    fromRoot("src/hooks/useMediaQuery.ts"),
  ];
  const publicFiles = publicPaths.flatMap((path) =>
    statSync(path).isDirectory() ? collectFiles(path) : [path],
  );
  const combined = publicFiles.map((path) => readFileSync(path, "utf8")).join("\n");
  const page = read("src/app/(site)/page.tsx");

  assert.doesNotMatch(combined, /AuthProvider|ProtectedAuthGate|AdminShell|features\/auth/);
  assert.match(page, /createPublicMenuServerApi/u);
  assert.match(page, /loadPublicMenuSnapshot\(api, "en"\)/u);
  assert.doesNotMatch(page, /@\/lib\/menu-data/u);
  assert.doesNotMatch(page, /\/api\/menu\/(?:categories|products)/u);
});

test("the Phase 1 hardcoded catalogue and placeholder products remain as inactive rollback material", () => {
  const menuData = fromRoot("src/lib/menu-data.ts");
  assert.equal(
    sha256(menuData),
    "a65456c49449b6011bf4a755059c5b0748b47e57d08d566910d0db90219ef9f4",
  );
  const productAssets = readdirSync(fromRoot("public/products")).filter((name) =>
    name.endsWith(".svg"),
  );
  assert.equal(productAssets.length, 54);
});

test("the unified package preserves the required dependency and gate union", () => {
  const manifest = JSON.parse(read("package.json"));
  assert.equal(manifest.name, "nash-unified");
  assert.deepEqual(manifest.dependencies, {
    "@gsap/react": "^2.1.2",
    gsap: "^3.15.0",
    next: "16.3.2",
    react: "19.2.8",
    "react-dom": "19.2.8",
  });
  assert.equal(manifest.scripts.typecheck, "next typegen && tsc --noEmit");
  for (const script of ["build", "start", "lint", "typecheck", "test"]) {
    assert.equal(typeof manifest.scripts[script], "string");
  }

  const lock = JSON.parse(read("package-lock.json"));
  assert.equal(lock.name, manifest.name);
  assert.equal(lock.version, manifest.version);
  assert.equal(lock.lockfileVersion, 3);
  assert.deepEqual(lock.packages[""].dependencies, manifest.dependencies);
  assert.deepEqual(lock.packages[""].devDependencies, manifest.devDependencies);
});

test("the environment example contains names only and no assigned values", () => {
  const source = read(".env.example");
  const assignments = source
    .split(/\r?\n/u)
    .filter((line) => /^[A-Za-z_][A-Za-z0-9_]*=/u.test(line));
  assert.deepEqual(assignments, ["NEXT_PUBLIC_API_BASE_URL=", "API_BASE_URL="]);
});

test("packaged documentation contains no literal IP-based service URL", () => {
  const documentation = collectFiles(fromRoot("docs"))
    .filter((path) => path.endsWith(".md"))
    .map((path) => readFileSync(path, "utf8"))
    .join("\n");

  assert.doesNotMatch(
    documentation,
    /https?:\/\/(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?/u,
  );
});

test("source contains no references to extraction workspaces or original project folders", () => {
  const thisTest = fileURLToPath(import.meta.url);
  const files = collectFiles(
    projectRoot,
    new Set(["node_modules", ".next", ".git"]),
  ).filter(
    (path) =>
      path !== thisTest &&
      /\.(?:ts|tsx|js|mjs|json|md|css)$/u.test(path),
  );
  const forbidden = [
    join("/", "mnt", "data", "nash-phase1-work"),
    ["New", "folder", "(12)"].join(" "),
    join("originals", "menu", "nash_menu"),
    join("originals", "admin", "nash-admin"),
    `C:${"\\".repeat(2)}`,
  ];

  for (const path of files) {
    const source = readFileSync(path, "utf8");
    for (const value of forbidden) {
      assert.equal(source.includes(value), false, `${relative(projectRoot, path)} contains ${value}`);
    }
  }
});
