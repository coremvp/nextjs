import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const output = ".cloudflare/output";
rmSync(".open-next", { recursive: true, force: true });
rmSync(output, { recursive: true, force: true });

function run(command, args) {
  const result = spawnSync(command, args, { stdio: "inherit", shell: process.platform === "win32" });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} failed (${result.status ?? result.signal})`);
}

function requireFile(path) {
  if (!existsSync(path)) throw new Error(`Missing Cloudflare build output: ${path}`);
}

try {
  run("opennextjs-cloudflare", ["build"]);
  for (const path of [".open-next/worker.js", ".open-next/assets/BUILD_ID", ".next/BUILD_ID", ".next/build-manifest.json", ".open-next/assets/_next/static"]) requireFile(path);
  if (readFileSync(".open-next/assets/BUILD_ID", "utf8").trim() !== readFileSync(".next/BUILD_ID", "utf8").trim()) {
    throw new Error("OpenNext assets do not match the current Next.js build");
  }
  if (readdirSync(".open-next/assets").length === 0) throw new Error("OpenNext assets are empty");
  // OpenNext serializes every .env mode independently of the selected build
  // environment. Worker secrets must come only from Cloudflare bindings.
  const envModule = ".open-next/cloudflare/next-env.mjs";
  requireFile(envModule);
  writeFileSync(envModule, "export const production = {};\nexport const development = {};\nexport const test = {};\n");
  run("cf-wrangler", ["build"]);
  for (const path of ["config.json", "workers/default/worker.config.json", "workers/default/bundle/worker.js", "workers/default/assets/BUILD_ID"]) requireFile(join(output, "v0", path));
  if (readFileSync(join(output, "v0/workers/default/assets/BUILD_ID"), "utf8").trim() !== readFileSync(".next/BUILD_ID", "utf8").trim()) {
    throw new Error("Cloudflare assets do not match the current Next.js build");
  }
} catch (error) {
  rmSync(output, { recursive: true, force: true });
  console.error(error);
  process.exitCode = 1;
}
