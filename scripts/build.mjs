import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

import { build } from "esbuild";

export async function buildOfflineShell() {
  const { outputFiles } = await build({
    entryPoints: ["src/ordering/offline-entry.tsx"],
    bundle: true,
    minify: true,
    write: false,
    format: "iife",
    platform: "browser",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const css = "src/components/ui/theme.css";
  const html = readFileSync("public/ordering-offline.html", "utf8");
  const version = createHash("sha256")
    .update(outputFiles[0].contents)
    .update(readFileSync(css))
    .update(html)
    .update(readFileSync("public/ordering-sw.js"))
    .digest("hex")
    .slice(0, 20);
  const base = "public/ordering-assets";
  const directory = `${base}/${version}`;
  mkdirSync(directory, { recursive: true });
  writeFileSync(`${directory}/index.html`, html.replaceAll("__VERSION__", version));
  copyFileSync(css, `${directory}/theme.css`);
  writeFileSync(`${directory}/offline.js`, outputFiles[0].contents);
  writeFileSync(`${base}/manifest.json`, JSON.stringify({ version }));
}

await buildOfflineShell();
if (!process.argv.includes("--shell-only")) {
  const buildNext = spawnSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], {
    stdio: "inherit",
  });
  process.exitCode = buildNext.status ?? 1;
}
