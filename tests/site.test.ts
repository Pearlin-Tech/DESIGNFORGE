import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { crawlSite } from "../src/site.js";

describe("DESIGNFORGE — site crawl", () => {
  it("follows local pages and reports links that are broken or go nowhere", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "df-site-"));
    try {
      const page = (name: string, body: string): void => fs.writeFileSync(path.join(tmp, name), body, "utf8");
      page("index.html", '<a href="menu.html#top">Menu</a><a class="x" href="https://example.org/">Out</a><a href="#">Nowhere</a><a href="../../etc/passwd">No</a>');
      page("menu.html", '<a href="index.html">Home</a><a href="gone.html">Gone</a><a href="mailto:">Mail</a>');
      page("chair.glb", "x");
      page("lamp.glb", "x");
      page("CREDITS.md", "lamp.glb: own work");
      const report = crawlSite(tmp);
      assert.deepEqual(report.uncredited, ["chair.glb"]);
      assert.deepEqual(report.pages, ["index.html", "menu.html"]);
      assert.deepEqual(report.broken, [{ page: "menu.html", href: "gone.html" }]);
      assert.deepEqual(report.empty, [{ page: "index.html", href: "#" }, { page: "menu.html", href: "mailto:" }]);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
