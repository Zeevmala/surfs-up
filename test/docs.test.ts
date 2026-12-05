import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { BREAK_TYPES, parseSpots } from "../scripts/lib/spots.mjs";

// The factory's paper trail is read by unattended runs, so it is tested like code:
// the design index, the brain, the factory block in CLAUDE.md, and the numbers and
// links that the documents state about the project.
const root = new URL("../", import.meta.url);
const read = (path: string) => fs.readFileSync(new URL(path, root), "utf8");
const list = (path: string) => fs.readdirSync(new URL(path, root));

const spots = parseSpots(read("data/spots.psv"));
const pkg = JSON.parse(read("package.json")) as { homepage?: string };

describe("the design index", () => {
  const sitemap = read("docs/designs/SITEMAP.md");
  const linked = [...sitemap.matchAll(/\]\(([^)]+\.md)\)/g)].map((m) => m[1]!);

  it("lists every design in docs/designs", () => {
    const designs = list("docs/designs").filter((name) => name.endsWith(".md") && name !== "SITEMAP.md");
    expect(designs.length).toBeGreaterThan(0);
    expect([...linked].sort()).toEqual(designs.sort());
  });

  it("names every design by its date", () => {
    for (const name of linked) expect(name).toMatch(/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+\.md$/);
  });
});

describe("the project brain", () => {
  const entries = read("docs/brain/DECISIONS.md")
    .split("\n")
    .filter((line) => line.startsWith("- "));

  it("dates every decision and gives its reason", () => {
    expect(entries.length).toBeGreaterThan(0);
    for (const entry of entries) expect(entry).toMatch(/^- \d{4}-\d{2}-\d{2} — .+ Why: /);
  });

  it("only appends: decisions are in date order", () => {
    const dates = entries.map((entry) => entry.slice(2, 12));
    expect(dates).toEqual([...dates].sort());
  });

  it("points every replacement at the date of an earlier decision", () => {
    const dates = new Set(entries.map((entry) => entry.slice(2, 12)));
    for (const entry of entries) {
      for (const clause of entry.match(/\(replaces\b[^)]*\)/g) ?? []) {
        const date = /\d{4}-\d{2}-\d{2}/.exec(clause)?.[0];
        expect(date, clause).toBeDefined();
        expect(dates.has(date!), clause).toBe(true);
        expect(date! <= entry.slice(2, 12), clause).toBe(true);
      }
    }
  });

  it("names and opens every lesson the way the curate run reads it", () => {
    for (const name of list("docs/brain/lessons").filter((n) => n !== ".gitkeep")) {
      const named = /^(\d{4}-\d{2}-\d{2})-issue-(\d+)\.md$/.exec(name);
      expect(named, name).not.toBeNull();
      const front = /^---\ndate: (\S+)\nticket: (\d+)\ntags: \[([a-z0-9]+(?:, [a-z0-9]+){0,3})\]\n---\n# \S/.exec(read(`docs/brain/lessons/${name}`));
      expect(front, `${name}: frontmatter is date, ticket, tags, then a # heading`).not.toBeNull();
      expect(front![1], name).toBe(named![1]);
      expect(front![2], name).toBe(named![2]);
    }
  });
});

describe("the factory block in CLAUDE.md", () => {
  const claude = read("CLAUDE.md");

  it("sits between the markers the factory installer refreshes it by, once", () => {
    expect(claude.match(/<!-- factory:start -->/g)).toHaveLength(1);
    expect(claude.match(/<!-- factory:end -->/g)).toHaveLength(1);
    const block = /<!-- factory:start -->\n([\s\S]*?)<!-- factory:end -->/.exec(claude)?.[1] ?? "";
    expect(block).toMatch(/^## Factory\n/);
    for (const heading of ["### Brain", "### Always", "### Ask first", "### Never"]) expect(block).toContain(heading);
  });

  it("names a gate, a design index and a draft folder that exist", () => {
    for (const path of [".factory/check.sh", ".factory/setup.sh", ".factory/review-checklist.md", "docs/designs/SITEMAP.md", "docs/designs/drafts", "docs/brain/DECISIONS.md", "docs/brain/lessons", "GLOSSARY.md"]) {
      expect(fs.existsSync(new URL(path, root)), path).toBe(true);
    }
  });

  it("keeps the gate scripts on LF endings in a Windows checkout", () => {
    expect(read(".gitattributes").split("\n")).toContain("*.sh text eol=lf");
  });
});

describe("what the documents say about the project", () => {
  const count = (type: string) => spots.filter((spot) => spot.type === type).length;
  const byType = `${count("reef")} reef, ${count("point")} point, ${count("beach")} beach, ${count("rivermouth")} river mouth`;

  it("counts the breaks as the gazetteer does", () => {
    expect(BREAK_TYPES.map(count).reduce((a, b) => a + b, 0)).toBe(spots.length);
    expect(read("README.md")).toContain(`${spots.length} breaks: ${byType}`);
    expect(read("docs/designs/2026-12-02-surf-map.md")).toContain(`${spots.length} breaks in \`data/spots.psv\`: ${byType}`);
    expect(read("CLAUDE.md")).toContain(`${spots.length} surf breaks`);
    expect(read("index.html")).toContain(`content="${spots.length} of the world's`);
  });

  it("gives one address for the published map, everywhere it is given", () => {
    const site = pkg.homepage;
    expect(site).toMatch(/^https:\/\/[a-z0-9-]+\.github\.io\/surfs-up\/$/);
    expect(read("README.md")).toContain(`(${site})`);
    expect(read("CLAUDE.md")).toContain(site);
    const html = read("index.html");
    expect(html).toContain(`<link rel="canonical" href="${site}" />`);
    expect(html).toContain(`<meta property="og:url" content="${site}" />`);
    expect(html).toContain(`<meta property="og:image" content="${site}preview.png" />`);
  });
});
