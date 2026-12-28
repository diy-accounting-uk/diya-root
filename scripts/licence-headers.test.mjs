// SPDX-License-Identifier: LicenseRef-PolyForm-Internal-Use-1.0.0
// Copyright (C) 2006-2026 DIY Accounting Limited

import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { extname, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const IDENTIFIER =
  "SPDX-License-Identifier: LicenseRef-PolyForm-Internal-Use-1.0.0";
const COPYRIGHT = "Copyright (C) 2006-2026 DIY Accounting Limited";
const LICENCE_NAME = "PolyForm Internal Use License 1.0.0";
const LICENCE_URL = "https://polyformproject.org/licenses/internal-use/1.0.0";

// Third-party files that keep their own notices.
const EXCLUDED_FILES = new Set([".mvn/wrapper/maven-wrapper.properties"]);

const slashes = [`// ${IDENTIFIER}`, `// ${COPYRIGHT}`];
const hashes = [`# ${IDENTIFIER}`, `# ${COPYRIGHT}`];
const markup = [`<!-- ${IDENTIFIER} -->`, `<!-- ${COPYRIGHT} -->`];

const HEADERS = {
  ".java": ["/*", ` * ${IDENTIFIER}`, ` * ${COPYRIGHT}`, " */"],
  ".js": slashes,
  ".mjs": slashes,
  ".cjs": slashes,
  ".sh": hashes,
  ".toml": hashes,
  ".yml": hashes,
  ".yaml": hashes,
  ".properties": hashes,
  ".html": markup,
  ".xml": markup,
  ".md": markup,
};

// The index of the first line the header may occupy, after whatever the format needs to stay first.
function skipIndex(lines, extension) {
  let i = 0;
  if (lines[0]?.startsWith("#!")) i = 1;
  if (/^<(\?xml|!doctype)\b/i.test(lines[i] ?? "")) i += 1;
  if (extension === ".md" && lines[0] === "---") {
    i = lines.indexOf("---", 1) + 1;
    while (lines[i] === "") i += 1;
  }
  return i;
}

function read(path) {
  return readFileSync(resolve(ROOT, path), "utf8");
}

test("every comment-capable tracked file carries the PolyForm identifier and the copyright line", () => {
  const tracked = execFileSync("git", ["ls-files"], {
    cwd: ROOT,
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean);
  const offenders = tracked.filter((path) => {
    const header = HEADERS[extname(path)];
    if (!header || EXCLUDED_FILES.has(path)) return false;
    const lines = read(path).split(/\r?\n/);
    const start = skipIndex(lines, extname(path));
    return !header.every((line, n) => lines[start + n] === line);
  });

  assert.deepEqual(offenders, []);
});

test("LICENSE, package.json and pom.xml declare the same licence", () => {
  assert.equal(read("LICENSE").split(/\r?\n/)[0], `# ${LICENCE_NAME}`);
  assert.equal(
    JSON.parse(read("package.json")).license,
    "SEE LICENSE IN LICENSE",
  );
  const licences =
    read("pom.xml").match(/<licenses>[\s\S]*?<\/licenses>/)?.[0] ?? "";
  assert.equal(licences.match(/<license>/g)?.length, 1);
  assert.ok(licences.includes(`<name>${LICENCE_NAME}</name>`));
  assert.ok(licences.includes(`<url>${LICENCE_URL}</url>`));
});
