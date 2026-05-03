import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathExists } from "../utils/fs.js";

export function linkGraphPath(vaultRoot: string) {
  return path.join(vaultRoot, "wiki", "_system", "link-graph.md");
}

export async function ensureLinkGraph(vaultRoot: string) {
  const file = linkGraphPath(vaultRoot);
  if (await pathExists(file)) return;
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, linkGraphTemplate(), "utf8");
}

export async function readLinkGraph(vaultRoot: string) {
  await ensureLinkGraph(vaultRoot);
  return readFile(linkGraphPath(vaultRoot), "utf8");
}

function linkGraphTemplate() {
  return `# Link Graph

This is a navigation helper. The real source of truth is the links inside wiki pages.

## Projects to Domains

## Domains to Concepts

## Decisions to Projects

## Sources to Pages
`;
}
