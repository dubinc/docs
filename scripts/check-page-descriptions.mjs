import { existsSync, readFileSync } from "node:fs";

const NAVIGATION_KEYS = [
  "tabs",
  "anchors",
  "dropdowns",
  "versions",
  "languages",
  "products",
  "groups",
  "pages",
];

function collectPages(node, pages) {
  if (typeof node === "string") {
    pages.push(node);
    return;
  }

  if (Array.isArray(node)) {
    for (const child of node) {
      collectPages(child, pages);
    }
    return;
  }

  if (!node || typeof node !== "object") {
    return;
  }

  for (const key of NAVIGATION_KEYS) {
    if (key in node) {
      collectPages(node[key], pages);
    }
  }
}

function findPageFile(page) {
  return [`${page}.mdx`, `${page}.md`].find((file) => existsSync(file));
}

function readFrontmatter(file) {
  const match = readFileSync(file, "utf8").match(/^---\r?\n([\s\S]*?)\r?\n---/);

  if (!match) {
    return {};
  }

  const fields = {};

  for (const line of match[1].split(/\r?\n/)) {
    const field = line.match(/^["']?([\w:-]+)["']?:\s*(.*)$/);

    if (field) {
      fields[field[1]] = field[2]
        .trim()
        .replace(/^["']|["']$/g, "")
        .trim();
    }
  }

  return fields;
}

const docsConfig = JSON.parse(readFileSync("docs.json", "utf8"));
const pages = [];
collectPages(docsConfig.navigation, pages);

const problems = [];

for (const page of new Set(pages)) {
  const file = findPageFile(page);

  if (!file) {
    problems.push(`${page}: no .mdx or .md file found`);
    continue;
  }

  const frontmatter = readFrontmatter(file);

  if (frontmatter.openapi || frontmatter.api) {
    continue;
  }

  if (!frontmatter.description) {
    problems.push(`${file}: missing frontmatter description`);
  }
}

if (problems.length > 0) {
  console.error(
    `${problems.length} page(s) in the docs.json navigation need a frontmatter description, which Mintlify uses in llms.txt:\n`,
  );

  for (const problem of problems) {
    console.error(`- ${problem}`);
  }

  process.exit(1);
}

console.log("Every page in the docs.json navigation has a description.");
