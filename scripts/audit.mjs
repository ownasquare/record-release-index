import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";

const secretSafeExec =
  "/Users/fortunevieyra/.codex/bin/codex-secret-safe-exec.py";
const allowedLicenses = new Set([
  "0BSD",
  "Apache-2.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "BSD-4-Clause",
  "BlueOak-1.0.0",
  "CC0-1.0",
  "ISC",
  "MIT",
  "MIT-0",
  "MPL-2.0",
  "Python-2.0",
  "Unicode-3.0",
  "Unlicense",
]);
const secretPatterns = [
  /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/,
  /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/,
  /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/,
  /\bnpm_[A-Za-z0-9]{36}\b/,
  /\bAKIA[A-Z0-9]{16}\b/,
  /\bxox[baprs]-[A-Za-z0-9-]{20,}\b/,
];
const textExtensions = new Set([
  ".cjs",
  ".css",
  ".env",
  ".html",
  ".js",
  ".json",
  ".jsx",
  ".key",
  ".lock",
  ".md",
  ".mdc",
  ".mjs",
  ".pem",
  ".py",
  ".sh",
  ".svg",
  ".toml",
  ".ts",
  ".tsx",
  ".txt",
  ".xml",
  ".yaml",
  ".yml",
]);

const listedFiles = execFileSync(
  secretSafeExec,
  [
    "--",
    "/usr/bin/git",
    "ls-files",
    "--cached",
    "--others",
    "--exclude-standard",
  ],
  { encoding: "utf8" },
)
  .trim()
  .split("\n")
  .filter(Boolean);

let scannedFileCount = 0;
for (const file of listedFiles) {
  const basename = file.split("/").at(-1) ?? "";
  const isEnvironmentFile = basename === ".env" || basename.startsWith(".env.");
  if (
    !textExtensions.has(extname(file)) &&
    !isEnvironmentFile &&
    !["LICENSE", ".gitignore", ".npmrc"].includes(basename)
  ) {
    continue;
  }
  const content = await readFile(file, "utf8");
  scannedFileCount += 1;
  if (secretPatterns.some((pattern) => pattern.test(content))) {
    throw new Error(`Secret-like content found in ${file}.`);
  }
}

const rootPackage = JSON.parse(await readFile("package.json", "utf8"));
const packageLock = JSON.parse(await readFile("package-lock.json", "utf8"));
const lockedPackages = Object.entries(packageLock.packages ?? {}).filter(
  ([location]) => location.startsWith("node_modules/"),
);
if (lockedPackages.length === 0) {
  throw new Error("The package lock contains no dependency package metadata.");
}

for (const [location, metadata] of lockedPackages) {
  const expression = String(metadata.license ?? "");
  const tokens = expression
    .replace(/[()]/g, " ")
    .split(/\s+(?:AND|OR|WITH)\s+|\s+/)
    .filter(Boolean);
  if (
    tokens.length === 0 ||
    tokens.some((token) => !allowedLicenses.has(token))
  ) {
    throw new Error(
      `Locked dependency ${location} has unapproved license metadata.`,
    );
  }
}

const directDependencies = Object.keys({
  ...(rootPackage.dependencies ?? {}),
  ...(rootPackage.devDependencies ?? {}),
});
for (const name of directDependencies) {
  const lockLocation = `node_modules/${name}`;
  if (!lockedPackages.some(([location]) => location === lockLocation)) {
    throw new Error(
      `Direct dependency ${name} is absent from the package lock.`,
    );
  }
  const installed = JSON.parse(
    await readFile(join("node_modules", name, "package.json"), "utf8"),
  );
  const locked = packageLock.packages[lockLocation];
  if (
    installed.name !== name ||
    typeof locked?.version !== "string" ||
    installed.version !== locked.version
  ) {
    throw new Error(`Direct dependency ${name} is not installed as locked.`);
  }
}

const expectedRootLicense = `MIT License

Copyright (c) 2026 Fortune Vieyra

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;
const rootLicense = await readFile("LICENSE", "utf8");
if (
  rootPackage.license !== "MIT" ||
  rootLicense.replace(/\r\n/g, "\n").trimEnd() !== expectedRootLicense
) {
  throw new Error("The root package and LICENSE file do not agree on MIT.");
}

console.log(
  `Tracked and non-ignored secret-pattern scan passed for ${scannedFileCount} project files.`,
);
console.log(
  `Lockfile license audit passed for ${lockedPackages.length} dependency packages.`,
);
console.log(
  `Direct install smoke passed for ${directDependencies.length} dependencies.`,
);
console.log("Root MIT license metadata and full text agree.");
