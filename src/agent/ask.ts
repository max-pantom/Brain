import { readFile } from "node:fs/promises";
import path from "node:path";
import type { BrainConfig } from "../vault/config.js";
import type { LLMProvider } from "../providers/types.js";
import { listMarkdown, searchMarkdown } from "../vault/search.js";

export async function answerFromWiki(input: {
  vaultRoot: string;
  config: BrainConfig;
  provider: LLMProvider;
  question: string;
}) {
  const [agents, index] = await Promise.all([
    readFile(path.join(input.vaultRoot, input.config.agent.schemaFile), "utf8"),
    readFile(path.join(input.vaultRoot, input.config.vault.masterIndexFile), "utf8")
  ]);

  const hits = await searchMarkdown(input.vaultRoot, [input.config.vault.wikiDir], input.question);
  const files = [...new Set(hits.map((hit) => hit.file))].slice(0, 8);
  const fallbackFiles = files.length ? files : (await listMarkdown(input.vaultRoot, [input.config.vault.wikiDir])).slice(0, 8);
  const contexts = await Promise.all(
    fallbackFiles.map(async (file) => ({
      file,
      content: await readFile(path.join(input.vaultRoot, file), "utf8")
    }))
  );

  const response = await input.provider.chat([
    {
      role: "system",
      content: `${agents}

Answer from the maintained wiki first. Cite pages using their file paths. If the wiki is insufficient, say what is missing.`
    },
    {
      role: "user",
      content: `Question: ${input.question}

wiki/master-index.md:
${index}

Relevant wiki pages:
${contexts.map((item) => `--- ${item.file} ---\n${item.content}`).join("\n\n")}`
    }
  ]);

  return response.content.trim();
}
