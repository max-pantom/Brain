import { readFile } from "node:fs/promises";
import path from "node:path";
import prompts from "prompts";
import { answerFromWiki } from "./agent/ask.js";
import { ingestOne } from "./agent/ingest-run.js";
import { createProvider } from "./providers/index.js";
import { loadConfig } from "./vault/config.js";
import { initVault } from "./vault/init.js";
import { listRawSourceStates, summarizeSourceStates } from "./vault/ledger.js";
import { listMarkdown } from "./vault/search.js";
import { loadEnvFile } from "./utils/env.js";
import { toPosix } from "./utils/fs.js";

type TuiState = {
  vaultPath: string;
  selectedFile: string;
  runText: string;
  outputText: string;
};

const defaultVaultPath = "/Users/macbook/Downloads/txts";
const minWidth = 92;
const minHeight = 28;

export async function runTui() {
  const state: TuiState = {
    vaultPath: process.cwd(),
    selectedFile: "wiki/master-index.md",
    runText: "state: idle\nmodel: pending\nlast: none",
    outputText: "type :help for commands"
  };

  while (true) {
    await render(state);
    const answer = await prompts({
      type: "text",
      name: "command",
      message: "brain>",
      initial: ""
    });
    const command = String(answer.command ?? "").trim();
    if (!command || command === ":quit" || command === "quit" || command === "q") return;

    try {
      await routeCommand(state, command);
    } catch (error) {
      state.runText = "state: error";
      state.outputText = error instanceof Error ? error.message : String(error);
    }
  }
}

async function routeCommand(state: TuiState, command: string) {
  const [name, ...rest] = command.replace(/^:/, "").split(/\s+/);
  const input = rest.join(" ");

  if (name === "help" || name === "?") {
    state.outputText = [
      "COMMANDS",
      ":status",
      ":sources [--new|--changed]",
      ":ingest raw/inbox/file.md",
      ":ingest --new",
      ":ingest --changed",
      ":ingest-all",
      ":ingest-changed",
      ":ingest-force",
      ":ask what does this wiki know?",
      ":open wiki/master-index.md",
      ":log",
      ":models",
      ":weave",
      ":worth",
      ":clean",
      ":experiments",
      ":auth",
      ":vault /path/to/vault",
      ":init [path]",
      ":quit",
      "",
      "Natural questions without ':' route to ask."
    ].join("\n");
    return;
  }

  if (name === "vault") {
    state.vaultPath = path.resolve(input || defaultVaultPath);
    state.selectedFile = "wiki/master-index.md";
    state.runText = "state: vault changed";
    state.outputText = `vault: ${state.vaultPath}`;
    return;
  }

  if (name === "init") {
    const result = await initVault({
      vault: input || state.vaultPath || defaultVaultPath,
      provider: "ollama-cloud",
      model: "gpt-oss:120b"
    });
    state.vaultPath = result.vaultRoot;
    state.runText = "state: initialized";
    state.outputText = `initialized: ${result.vaultRoot}`;
    return;
  }

  if (name === "status") {
    state.runText = "state: status";
    state.outputText = await statusText(state.vaultPath);
    return;
  }

  if (name === "sources") {
    state.runText = "state: source ledger";
    state.outputText = await sourcesText(state.vaultPath, input);
    state.selectedFile = "wiki/_system/ingest-ledger.md";
    return;
  }

  if (name === "auth") {
    await loadEnvFile(state.vaultPath);
    const { config } = await loadConfig(state.vaultPath);
    const apiKey = config.provider.apiKeyEnv ? process.env[config.provider.apiKeyEnv] : undefined;
    const status = await createProvider(config).validateConfig();
    state.runText = `state: auth\nprovider: ${config.provider.mode}\nmodel: ${config.provider.model}`;
    state.outputText = [
      `Provider: ${config.provider.mode === "cloud" ? "Ollama Cloud" : "Local Ollama"}`,
      `Base URL: ${config.provider.baseUrl}`,
      `API key: ${config.provider.apiKeyEnv ? (apiKey ? "found" : "missing") : "not required"}`,
      `Status: ${status.ok ? "connected" : status.message}`
    ].join("\n");
    return;
  }

  if (name === "models") {
    await loadEnvFile(state.vaultPath);
    const { config } = await loadConfig(state.vaultPath);
    state.runText = `state: listing models\nprovider: ${config.provider.mode}`;
    await render(state);
    const models = await createProvider(config).listModels();
    state.outputText = ["AVAILABLE MODELS", "", ...models.map((model) => model.name)].join("\n");
    state.runText = `state: done\nmodels: ${models.length}`;
    return;
  }

  if (name === "experiments") {
    const { config } = await loadConfig(state.vaultPath);
    state.runText = "state: experiments";
    state.outputText = JSON.stringify(config.experimental, null, 2);
    return;
  }

  if (name === "weave") {
    const { buildAliasRegistry, writeAliasRegistry } = await import("./wiki/aliases.js");
    const registry = await buildAliasRegistry(state.vaultPath);
    await writeAliasRegistry(state.vaultPath, registry);
    state.selectedFile = "wiki/_system/aliases.md";
    state.runText = `state: weave\nalias groups: ${registry.entries.length}`;
    state.outputText = registry.entries.length
      ? registry.entries.map((entry) => `${entry.canonical}: ${entry.pages.join(", ")}`).join("\n")
      : "No likely aliases detected.";
    return;
  }

  if (name === "worth") {
    const { buildWorthReport, renderWorthReport } = await import("./wiki/worth.js");
    const { config, vaultRoot } = await loadConfig(state.vaultPath);
    state.selectedFile = "wiki/_system/aliases.md";
    state.runText = "state: worth report";
    state.outputText = renderWorthReport(await buildWorthReport(vaultRoot, config));
    return;
  }

  if (name === "clean") {
    const { pruneWiki, renderWorthReport } = await import("./wiki/worth.js");
    const { config, vaultRoot } = await loadConfig(state.vaultPath);
    const result = await pruneWiki({
      vaultRoot,
      config,
      delete: false,
      emptyOnly: false,
      weakOnly: false,
      orphansOnly: false
    });
    state.runText = `state: clean\nmoved: ${result.touched.length}`;
    state.outputText = `${renderWorthReport(result.report)}\n\nMoved to trash: ${result.touched.length}`;
    return;
  }

  if (name === "ingest") {
    await ingestSource(state, input);
    return;
  }

  if (name === "ingest-all") {
    await ingestSource(state, "--new");
    return;
  }

  if (name === "ingest-changed") {
    await ingestSource(state, "--changed");
    return;
  }

  if (name === "ingest-force") {
    await ingestSource(state, "--all");
    return;
  }

  if (name === "ask") {
    await askWiki(state, input);
    return;
  }

  if (name === "open") {
    state.selectedFile = input || "wiki/master-index.md";
    state.runText = `state: opened\nfile: ${state.selectedFile}`;
    state.outputText = `previewing ${state.selectedFile}`;
    return;
  }

  if (name === "log") {
    const { config } = await loadConfig(state.vaultPath);
    state.selectedFile = config.vault.logFile;
    state.runText = "state: opened log";
    state.outputText = `previewing ${config.vault.logFile}`;
    return;
  }

  if (!command.startsWith(":") && (command.includes("?") || command.length > 8)) {
    await askWiki(state, command);
    return;
  }

  state.runText = "state: unknown command";
  state.outputText = `Unknown command: ${command}. Type :help.`;
}

async function ingestSource(state: TuiState, sourceInput: string) {
  await loadEnvFile(state.vaultPath);
  const { config, vaultRoot } = await loadConfig(state.vaultPath);
  const provider = createProvider(config);
  let source = sourceInput;

  if (source === "--new" || source === "--changed" || source === "--all") {
    const states = await listRawSourceStates(vaultRoot, config);
    const selected = states.filter((item) => {
      if (source === "--new") return item.state === "new";
      if (source === "--changed") return item.state === "changed";
      return true;
    });

    if (!selected.length) {
      state.runText = "state: idle";
      state.outputText = `No ${source.replace("--", "")} sources.`;
      return;
    }

    const outputs: string[] = [`FOUND ${selected.length} SOURCE${selected.length === 1 ? "" : "S"}`];
    let index = 1;
    for (const item of selected) {
      state.runText = [
        `task: ingest ${source}`,
        `state: reading source`,
        `file: ${item.path}`,
        `progress: ${progressBar(index - 1, selected.length)}`
      ].join("\n");
      await render(state);
      const result = await ingestOne({ vaultRoot, config, provider, sourcePath: item.path });
      outputs.push("");
      outputs.push(`INGESTED ${item.path}`);
      outputs.push(...result.written.map((file) => `${file.action.toUpperCase()} ${file.path}`));
      outputs.push(`SUMMARY ${result.summary}`);
      state.selectedFile = result.written.find((file) => file.path === config.vault.masterIndexFile)?.path ?? result.written[0]?.path ?? state.selectedFile;
      index += 1;
    }
    state.runText = `state: done\nprogress: ${progressBar(selected.length, selected.length)}`;
    state.outputText = outputs.join("\n");
    return;
  }

  if (!source) {
    const sources = await listMarkdown(vaultRoot, [config.vault.rawDir]);
    const answer = await prompts({
      type: sources.length ? "autocomplete" : "text",
      name: "source",
      message: sources.length ? "Source to ingest" : "Source path under raw/",
      choices: sources.map((item) => ({ title: item, value: item }))
    });
    source = answer.source;
  }

  if (!source) return;
  const absoluteSource = path.isAbsolute(source) ? source : path.resolve(vaultRoot, source);
  const sourcePath = toPosix(path.relative(vaultRoot, absoluteSource));
  if (!sourcePath.startsWith(`${config.vault.rawDir}/`)) {
    throw new Error(`Ingest source must be under ${config.vault.rawDir}/`);
  }

  state.runText = [
    `task: ingest`,
    `state: reading source`,
    `file: ${sourcePath}`,
    `progress: ${progressBar(1, 3)}`
  ].join("\n");
  await render(state);

  const result = await ingestOne({ vaultRoot, config, provider, sourcePath });
  state.selectedFile = result.written.find((file) => file.path === config.vault.masterIndexFile)?.path ?? result.written[0]?.path ?? state.selectedFile;
  state.runText = `state: done\nprogress: ${progressBar(3, 3)}\nchanged: ${result.written.length}`;
  state.outputText = [
    `INGEST COMPLETE ${sourcePath}`,
    "",
    ...result.written.map((file) => `${file.action.toUpperCase()} ${file.path}`),
    "",
    `SUMMARY ${result.summary}`
  ].join("\n");
}

async function askWiki(state: TuiState, question: string) {
  if (!question) {
    const answer = await prompts({ type: "text", name: "question", message: "Question" });
    question = answer.question;
  }
  if (!question) return;

  await loadEnvFile(state.vaultPath);
  const { config, vaultRoot } = await loadConfig(state.vaultPath);
  state.runText = `task: ask\nstate: reading wiki\nmodel: ${config.provider.model}`;
  state.outputText = question;
  await render(state);
  state.outputText = await answerFromWiki({
    vaultRoot,
    config,
    provider: createProvider(config),
    question
  });
  state.runText = `state: done\nlast: ask\nmodel: ${config.provider.model}`;
}

async function render(state: TuiState) {
  const columns = Math.max(process.stdout.columns || minWidth, minWidth);
  const rows = Math.max(process.stdout.rows || minHeight, minHeight);
  const width = columns - 2;
  const height = rows - 4;
  const leftWidth = Math.max(25, Math.floor(width * 0.28));
  const rightWidth = Math.max(22, Math.floor(width * 0.27));
  const centerWidth = width - leftWidth - rightWidth - 2;
  const topHeight = Math.max(15, Math.floor(height * 0.66));
  const bottomHeight = height - topHeight - 1;

  const [explorer, preview, run, output] = await Promise.all([
    explorerLines(state.vaultPath, leftWidth - 2),
    previewLines(state.vaultPath, state.selectedFile, centerWidth - 2),
    Promise.resolve(formatPlain(state.runText, rightWidth - 2)),
    Promise.resolve(formatPlain(state.outputText, width - 2))
  ]);

  console.clear();
  console.log(headerLine(width));
  console.log(join3(
    paneTitle("WIKI", leftWidth),
    paneTitle("FILE", centerWidth),
    paneTitle("RUN", rightWidth)
  ));
  for (let i = 0; i < topHeight - 2; i += 1) {
    console.log(join3(
      paneLine(explorer[i], leftWidth),
      paneLine(preview[i], centerWidth),
      paneLine(run[i], rightWidth)
    ));
  }
  console.log(splitLine(width, leftWidth, centerWidth, rightWidth));
  console.log(paneTitle("OUTPUT", width));
  for (let i = 0; i < bottomHeight - 2; i += 1) {
    console.log(paneLine(output[i], width));
  }
  console.log(footerLine(width));
  console.log(`brain> ${dim("commands: :status :sources :ingest-all :weave :worth :clean :ask :open :help :quit")}`);
}

async function explorerLines(vaultPath: string, width: number) {
  try {
    const { config, vaultRoot } = await loadConfig(vaultPath);
    const files = await listMarkdown(vaultRoot, [config.vault.wikiDir, config.vault.rawDir, config.vault.outputDir]);
    const roots = [
      "wiki/",
      "  master-index.md",
      "  log.md",
      "  domains/",
      "  concepts/",
      "  projects/",
      "  people/",
      "  sources/",
      "raw/",
      "output/"
    ];
    const recent = files.slice(0, 30).map((file) => `  ${file}`);
    return formatPlain([...roots, "", "FILES", ...recent].join("\n"), width);
  } catch {
    return formatPlain(`no vault\n\n:init ${defaultVaultPath}`, width);
  }
}

async function previewLines(vaultPath: string, file: string, width: number) {
  try {
    const { vaultRoot } = await loadConfig(vaultPath);
    const content = await readFile(path.join(vaultRoot, file), "utf8");
    return renderMarkdown(content, width);
  } catch {
    return formatPlain(`Cannot preview ${file}`, width);
  }
}

async function statusText(vaultPath: string) {
  const { config, vaultRoot } = await loadConfig(vaultPath);
  const [sourceStates, wikiPages, outputFiles] = await Promise.all([
    listRawSourceStates(vaultRoot, config),
    listMarkdown(vaultRoot, [config.vault.wikiDir]),
    listMarkdown(vaultRoot, [config.vault.outputDir])
  ]);
  const summary = summarizeSourceStates(sourceStates);

  return [
    `VAULT ${vaultRoot}`,
    `PROVIDER ${config.provider.mode === "cloud" ? "Ollama Cloud" : "Local Ollama"}`,
    `MODEL ${config.provider.model}`,
    `WRITE ${config.agent.writeMode}`,
    `RAW ${summary.total}`,
    `INGESTED ${summary.ingested}`,
    `NEW ${summary.new}`,
    `CHANGED ${summary.changed}`,
    `WIKI ${wikiPages.length}`,
    `OUTPUT ${outputFiles.length}`
  ].join("\n");
}

async function sourcesText(vaultPath: string, filter: string) {
  const { config, vaultRoot } = await loadConfig(vaultPath);
  const states = await listRawSourceStates(vaultRoot, config);
  const summary = summarizeSourceStates(states);
  const filtered = states.filter((source) => {
    if (filter === "--new") return source.state === "new";
    if (filter === "--changed") return source.state === "changed";
    return true;
  });

  return [
    "SOURCES",
    "",
    `TOTAL ${summary.total}`,
    `INGESTED ${summary.ingested}`,
    `NEW ${summary.new}`,
    `CHANGED ${summary.changed}`,
    "",
    ...filtered.map((source) => `${source.state.padEnd(8)} ${source.path}`)
  ].join("\n");
}

function renderMarkdown(content: string, width: number) {
  const withoutFrontmatter = content.replace(/^---\n[\s\S]*?\n---\n?/, (match) => {
    const lines = match.trim().split("\n").slice(1, -1);
    return `${dim("METADATA")}\n${lines.slice(0, 8).map((line) => dim(line)).join("\n")}\n\n`;
  });

  const lines = withoutFrontmatter.split(/\r?\n/).map((line) => {
    if (/^# /.test(line)) return bright(line.toUpperCase());
    if (/^## /.test(line)) return bright(line);
    if (/^### /.test(line)) return line;
    if (/^\s*[-*] /.test(line)) return line.replace(/^(\s*)[-*] /, "$1- ");
    return line.replace(/\[\[([^\]]+)]]/g, (_, link: string) => cyan(`[[${link}]]`));
  });

  return wrapLines(lines, width);
}

function formatPlain(content: string, width: number) {
  return wrapLines(content.split(/\r?\n/), width);
}

function wrapLines(lines: string[], width: number) {
  const output: string[] = [];
  for (const line of lines) {
    const clean = line || "";
    if (visibleLength(clean) <= width) {
      output.push(clean);
      continue;
    }
    let remaining = clean;
    while (visibleLength(remaining) > width) {
      output.push(sliceVisible(remaining, width));
      remaining = remaining.slice(sliceVisible(remaining, width).length);
    }
    output.push(remaining);
  }
  return output;
}

function paneTitle(title: string, width: number) {
  return `| ${bright(title.padEnd(width - 3))}|`;
}

function paneLine(line: string | undefined, width: number) {
  return `| ${padVisible(line ?? "", width - 3)}|`;
}

function join3(left: string, center: string, right: string) {
  return `${left}${center.slice(1)}${right.slice(1)}`;
}

function headerLine(width: number) {
  return `+${"-".repeat(width - 2)}+`;
}

function footerLine(width: number) {
  return `+${"-".repeat(width - 2)}+`;
}

function splitLine(width: number, left: number, center: number, right: number) {
  return `+${"-".repeat(left - 2)}+${"-".repeat(center - 2)}+${"-".repeat(right - 2)}+`;
}

function progressBar(done: number, total: number) {
  const length = 18;
  const filled = total <= 0 ? 0 : Math.round((done / total) * length);
  return `${"█".repeat(filled)}${"░".repeat(length - filled)} ${total ? Math.round((done / total) * 100) : 0}%`;
}

function bright(input: string) {
  return `\x1b[97m${input}\x1b[0m`;
}

function dim(input: string) {
  return `\x1b[90m${input}\x1b[0m`;
}

function cyan(input: string) {
  return `\x1b[36m${input}\x1b[0m`;
}

function visibleLength(input: string) {
  return input.replace(/\x1b\[[0-9;]*m/g, "").length;
}

function padVisible(input: string, width: number) {
  const length = visibleLength(input);
  if (length >= width) return sliceVisible(input, width);
  return `${input}${" ".repeat(width - length)}`;
}

function sliceVisible(input: string, width: number) {
  let output = "";
  let visible = 0;
  for (let i = 0; i < input.length && visible < width; i += 1) {
    if (input[i] === "\x1b") {
      const match = /\x1b\[[0-9;]*m/.exec(input.slice(i));
      if (match) {
        output += match[0];
        i += match[0].length - 1;
        continue;
      }
    }
    output += input[i];
    visible += 1;
  }
  return output;
}
