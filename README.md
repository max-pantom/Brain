# Brain CLI

`brain` is a local-first TUI agent harness for maintaining an AI-written Obsidian wiki.

Obsidian is the reading layer. Markdown is the database. The CLI/TUI is the operating layer. The agent writes durable knowledge directly into `wiki/` and generated artifacts into `output/`.

## Current Milestone

Implemented:

- `brain tui`
- `brain init`
- `brain auth check`
- `brain models`
- `brain ingest`
- `brain ingest --new`
- `brain ingest --changed`
- `brain ingest --all`
- `brain ingest-all`
- `brain ingest-changed`
- `brain ingest-force`
- `brain ask`
- `brain sources`
- `brain experiments`
- `brain weave`
- `brain worth`
- `brain prune`
- `brain clean`
- `brain sync`
- `brain reorganize`
- `brain compress`
- `brain status`

No proposal layer. No `_proposals`. No `diff/apply`. Brain writes directly to `wiki/` and records activity in `wiki/log.md`.

## Vault Shape

```txt
vault/
  raw/
  wiki/
    master-index.md
    log.md
    domains/
    sources/
    concepts/
    projects/
    people/
    patterns/
    questions/
    reflections/
    decisions/
    _system/
  output/
    reports/
    briefs/
    exports/
    slides/
    diagrams/
    summaries/
    tasks/
    answers/
  AGENTS.md
  brain.config.json
  .brain/
    ingest-ledger.json
```

## Run From This Repo

No global install and no `node_modules` inside your vault:

```bash
cd /Users/macbook/Downloads/txts
/Users/macbook/Desktop/code/Brain/brain
```

Command form:

```bash
/Users/macbook/Desktop/code/Brain/brain status
/Users/macbook/Desktop/code/Brain/brain ingest raw/articles/file.md
/Users/macbook/Desktop/code/Brain/brain ingest-all
/Users/macbook/Desktop/code/Brain/brain ingest-changed
/Users/macbook/Desktop/code/Brain/brain sources
/Users/macbook/Desktop/code/Brain/brain ask "what does my wiki know about agents?"
```

Optional alias:

```bash
alias brain="/Users/macbook/Desktop/code/Brain/brain"
```

## TUI Commands

Open the workstation:

```bash
brain
```

Inside the TUI:

```txt
:status
:sources
:sources --new
:ingest raw/inbox/file.md
:ingest-all
:ingest-changed
:ingest-force
:weave
:worth
:clean
:experiments
:ask what are my repeated ideas?
:open wiki/master-index.md
:log
:models
:auth
:help
:quit
```

Natural questions also route to `ask`.

The TUI uses a monochrome pane layout:

```txt
WIKI        file explorer
FILE        markdown preview
RUN         active task/status
OUTPUT      command output and agent results
brain>      command bar
```

Markdown preview strips noisy frontmatter into a compact metadata block, emphasizes headings, keeps lists readable, and highlights wikilinks.

## Experimental Features

Experimental behavior is controlled in `brain.config.json`:

```json
{
  "experimental": {
    "aliasNormalization": true,
    "wikiWeaving": true,
    "domainExpansion": {
      "enabled": true,
      "promoteConceptAfterSources": 6,
      "promoteConceptAfterLinks": 8
    },
    "selfRefactor": false,
    "memoryCompression": {
      "enabled": false,
      "sourceThreshold": 30
    }
  }
}
```

`brain weave` currently runs deterministic alias detection and writes `.brain/aliases.json` plus `wiki/_system/aliases.md`. This catches likely duplicates such as `jack_butcher`, `jackbutcher`, `@jackbutcher`, and `Jack Butcher`.

`brain worth` shows local wiki health without calling the model.

`brain prune` moves weak pages to `wiki/_trash/YYYY-MM-DD/` by default. Use `brain prune --delete` only for explicit hard deletion.

`brain clean` runs local cleanup and safe pruning.

`brain sync` runs the power loop: ingest new sources, weave aliases, and prune weak pages.

## Wiki Rules

Domains are the main wiki. Concepts are the atoms. Projects are your builds. Sources are receipts. Log is timeline. Master index is map. Output is deliverables.

The agent rules intentionally avoid treating `@mentions` as people. External software, organizations, and platforms should be mentioned inside relevant domain/concept/source pages instead of becoming top-level folders. `projects/` is reserved for user-owned or user-planned work.

## API Key

Brain loads `.env` from the current folder or vault. Put this in your vault if you do not want to export the key every time:

```bash
OLLAMA_API_KEY="your_key_here"
```

Ollama direct cloud API uses `https://ollama.com/api` with bearer auth via `OLLAMA_API_KEY`.
