// This site was forked out of the TeachersDesk suite, and every site under
// one origin shares a single localStorage. So the one hard rule of the fork:
// this site keeps its own key and never touches the suite's, or it would
// read and overwrite another site's data.

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const storageJs = readFileSync(path.resolve(here, "..", "..", "shared", "storage.js"), "utf8");
const indexHtml = readFileSync(path.resolve(here, "..", "index.html"), "utf8");

const key = storageJs.match(/^const KEY = '([^']+)';$/m)?.[1];

describe("storage key", () => {
  it("is this site's own, not the suite's", () => {
    expect(key, "KEY not found in shared/storage.js").toBeDefined();
    expect(key).not.toBe("teachersdesk:v1");
  });

  // index.html repeats the key as a literal (it runs before any module
  // loads). If the two drift, the saved theme stops applying before paint.
  it("index.html's theme script reads the key storage.js writes", () => {
    expect(indexHtml).toContain(`localStorage.getItem('${key}')`);
  });

  it("no code names another site's key", () => {
    for (const source of [storageJs, indexHtml]) {
      expect(source).not.toMatch(/['"`]teachersdesk:v1['"`]/);
      expect(source).not.toContain("mathBingoSettings_v1");
    }
  });
});
