import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  existsSync,
  readFileSync,
  readdirSync,
} from "node:fs";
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

function sha256(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

test("Phase 4 production route consumes the Phase 3 server contract boundary", () => {
  const page = read("src/app/(site)/page.tsx");

  assert.match(page, /createPublicMenuServerApi/u);
  assert.match(page, /loadPublicMenuSnapshot\(api, "en"\)/u);
  assert.match(page, /createPublicMenuPresentation/u);
  assert.match(page, /resolvePublicMenuApiBaseUrl/u);
  assert.match(page, /dynamic = "force-dynamic"/u);
  assert.doesNotMatch(page, /@\/lib\/menu-data/u);
  assert.doesNotMatch(page, /fetch\s*\(/u);
  assert.doesNotMatch(page, /\/api\/menu\/(?:categories|products)/u);
});

test("hardcoded rollback catalogue and all 54 placeholder Products remain packaged but inactive", () => {
  const menuDataPath = fromRoot("src/lib/menu-data.ts");
  assert.equal(
    sha256(menuDataPath),
    "a65456c49449b6011bf4a755059c5b0748b47e57d08d566910d0db90219ef9f4",
  );
  assert.match(read("src/lib/menu-data.ts"), /INITIAL_CATEGORY_ID: CategoryId = "ice-tea"/u);
  assert.equal(
    readdirSync(fromRoot("public/products")).filter((name) => name.endsWith(".svg"))
      .length,
    54,
  );
});

test("no customer-facing fixture route or frontend Public API proxy was introduced", () => {
  assert.equal(existsSync(fromRoot("src/app/api/menu")), false);
  assert.equal(existsSync(fromRoot("src/app/(site)/fixtures")), false);
  assert.equal(existsSync(fromRoot("src/app/(site)/contract")), false);
});

test("Public contract modules remain independent from Admin features and auth", () => {
  const files = collectFiles(fromRoot("src/features/public-menu")).filter((path) =>
    /\.ts$/u.test(path),
  );
  const combined = files.map((path) => readFileSync(path, "utf8")).join("\n");

  assert.doesNotMatch(
    combined,
    /features\/(?:auth|categories|products|ingredients|dashboard|security)/u,
  );
  assert.doesNotMatch(
    combined,
    /AuthProvider|ProtectedAuthGate|AuthenticatedHttpTransport|bearerToken/u,
  );
});

test("Public API implementation contains no auth relay, Authorization, or cookie credential behavior", () => {
  const apiFiles = collectFiles(fromRoot("src/features/public-menu/api"));
  const combined = apiFiles.map((path) => readFileSync(path, "utf8")).join("\n");

  assert.doesNotMatch(combined, /\/api\/auth|Authorization|refresh token|cookie/u);
  assert.doesNotMatch(combined, /credentials\s*:\s*["'](?:include|same-origin)["']/u);
  assert.match(combined, /credentials:\s*["']omit["']/u);
  assert.match(combined, /Accept-Language/u);
  assert.match(combined, /cache:\s*"no-store"/u);
});

test("server API construction is not imported by any client component", () => {
  const sourceFiles = collectFiles(fromRoot("src")).filter((path) =>
    /\.(?:ts|tsx)$/u.test(path),
  );

  for (const path of sourceFiles) {
    const source = readFileSync(path, "utf8");
    if (!/^\s*["']use client["'];/u.test(source)) {
      continue;
    }

    assert.doesNotMatch(
      source,
      /public-menu-server-api/u,
      `${relative(projectRoot, path).replaceAll("\\", "/")} must not import the server API`,
    );
  }
});

test("Public contract test compilation includes the dedicated feature boundary", () => {
  const config = JSON.parse(read("tsconfig.phase1-tests.json"));
  assert.ok(config.include.includes("src/features/public-menu/**/*.ts"));
});

test("the auth relay remains exactly five fixed routes and no general proxy exists", () => {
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

test("Public contract does not invent a backend currency field", () => {
  const dto = read("src/features/public-menu/api/public-menu-dto.ts");
  const productModel = read("src/features/public-menu/model/public-menu-product.ts");
  assert.doesNotMatch(dto, /currency/u);
  assert.doesNotMatch(productModel, /currency/u);
});

test("Public feature source contains no concrete environment host", () => {
  const files = collectFiles(fromRoot("src/features/public-menu"));
  const combined = files.map((path) => readFileSync(path, "utf8")).join("\n");

  assert.doesNotMatch(combined, /https?:\/\/(?:\d{1,3}\.){3}\d{1,3}/u);
  assert.doesNotMatch(combined, /localhost(?::\d+)?/u);
  assert.doesNotMatch(combined, /NEXT_PUBLIC_API_BASE_URL\s*=|API_BASE_URL\s*=/u);
});
