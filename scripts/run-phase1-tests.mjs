import { spawnSync } from "node:child_process";
import { readdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { isAbsolute, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const outputDir = ".phase1-test-dist";
const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const localTypescriptRoot = join(projectRoot, "node_modules", "typescript");
const require = createRequire(import.meta.url);

function resolveLocalTypescriptCli() {
  const tscCli = require.resolve("typescript/lib/tsc.js");
  const relativeCliPath = relative(localTypescriptRoot, tscCli);

  if (
    relativeCliPath === ".." ||
    relativeCliPath.startsWith(`..${sep}`) ||
    isAbsolute(relativeCliPath)
  ) {
    throw new Error(
      "Phase 1 tests require the project's installed TypeScript. Run npm ci before npm test.",
    );
  }

  return tscCli;
}

function collectTests(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory()
      ? collectTests(path)
      : entry.name.endsWith(".test.mjs")
        ? [path]
        : [];
  });
}

rmSync(outputDir, { recursive: true, force: true });

try {
  const tscCli = resolveLocalTypescriptCli();
  const compile = spawnSync(
    process.execPath,
    [tscCli, "-p", "tsconfig.phase1-tests.json"],
    { stdio: "inherit" },
  );

  if (compile.error) {
    throw compile.error;
  }
  if (compile.status !== 0) {
    process.exitCode = compile.status ?? 1;
  } else {
    const tests = collectTests("tests");
    const run = spawnSync(process.execPath, ["--test", ...tests], {
      stdio: "inherit",
    });

    if (run.error) {
      throw run.error;
    }
    process.exitCode = run.status ?? 1;
  }
} finally {
  rmSync(outputDir, { recursive: true, force: true });
}
