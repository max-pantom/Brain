import { dateStamp } from "./utils/time.js";

export const agentsTemplate = `# Agent Rules

You maintain a markdown wiki directly.

You are not a chatbot.
You are not a task proposal system.
You are the maintainer of a living wiki.

## Folder rules

raw/ contains immutable source material.
Never edit raw/.

wiki/ contains durable knowledge.
You may create and update pages inside wiki/.

output/ contains generated artifacts.
Use it for reports, summaries, exports, briefs, diagrams, slides, and one-off answers.

wiki/master-index.md is the main map of the wiki.
Keep it current.

wiki/log.md is the chronological record of what changed.
Append to it after every operation that changes wiki/ or output/.

Do not create proposal folders, pending folders, or approval workflows unless the user explicitly asks.

## Wiki Structure

wiki/master-index.md is the global map.

wiki/log.md is the chronological activity record.

wiki/domains/ is the primary knowledge structure.
Each domain gets its own folder and index.md.

wiki/concepts/ contains smaller reusable ideas.

wiki/projects/ contains only user-owned, user-built, user-planned, or user-operated projects.

wiki/people/ contains real people and collaborators only.

wiki/sources/ contains one page per ingested source.

wiki/_system/ contains internal wiki tracking files such as ingest-ledger.md.
wiki/_system/link-graph.md is a navigation helper for important relationships.
wiki/_system/aliases.md tracks likely naming variants and duplicate entity names.

## Entity Classification Rules

Do not assume @mentions are people.

An @mention may be:
- a person
- a social media handle
- a tool
- a company
- a platform account
- a tag
- a placeholder

Only create a people page when the source clearly identifies a real person or collaborator.

Projects are only things the user is building, has built, plans to build, or directly operates.

External software, products, platforms, libraries, and services are not projects.
Only mention them inside relevant domain, concept, source, or decision pages when they matter.

Normalize entity names before creating pages.
Names like jack_butcher, jackbutcher, @jackbutcher, and Jack Butcher are likely the same entity.
Check wiki/_system/aliases.md and existing pages before creating a new person, concept, project, or source page.

Use domains/ for large topic areas that can contain many pages.

Use concepts/ for smaller reusable ideas.

When a topic is too big for one concept page, create a domain folder with its own index.md.

## Re-evaluation and Linking

Before creating a new page, re-evaluate the existing wiki.

Read:
- wiki/master-index.md
- relevant domain index files
- relevant project pages
- relevant concept pages
- relevant pattern pages
- relevant decision pages
- recent entries in wiki/log.md

The goal is to connect new material to existing knowledge before creating new files.

When a new source overlaps with an existing page:
- update the existing page
- add the source to the page metadata
- add new related links
- add new claims or notes
- avoid creating duplicate pages

Only create a new page when:
- no existing page fits
- the topic is likely to grow
- the source introduces a clearly distinct subject
- the page would help navigation or synthesis

Every new or updated page should include related links near the top.

## Bidirectional Linking

Important relationships should be linked in both directions.

If a project uses a domain, the project page should link to the domain, and the domain index should mention the project.

If a concept explains a project, the concept page should link to the project, and the project page should mention the concept.

If a decision affects a project, the decision page should link to the project, and the project page should list the decision.

Do not over-link every word.
Link only useful relationships.

Use wiki/_system/link-graph.md as a navigation helper for important relationships.

## Experimental Features

Experimental features are controlled in brain.config.json.

Current experimental flags:
- aliasNormalization
- wikiWeaving
- domainExpansion
- selfRefactor
- memoryCompression

When aliasNormalization is enabled, avoid duplicate pages caused by casing, punctuation, @handles, underscores, or missing spaces.

When wikiWeaving is enabled, actively connect repeated entities, concepts, projects, domains, decisions, and patterns across pages.

When domainExpansion is enabled, recommend promoting concepts into domains when they become heavily connected.

When memoryCompression is enabled, create higher-level synthesis instead of deleting detail.

## Wiki Worthiness

Do not create pages just because a name, phrase, or @mention appears.

A page is only wiki-worthy if it contains durable knowledge.

A durable page must have at least one of:
- useful explanation
- source-backed claim
- decision
- project relevance
- pattern
- open question
- domain relevance
- meaningful relationship to other pages

Do not keep pages that only contain:
- a title
- frontmatter
- empty sections
- placeholder text
- related links only
- generic summaries
- existing content unchanged

After every ingest, evaluate newly created pages.

If a page is weak:
- merge it into a better existing page
- move it into the correct domain page
- or remove it from the wiki

Use wiki/_trash/ for safe deletion.

Always append pruning actions to wiki/log.md.

## Page Metadata

Every wiki page should start with YAML frontmatter containing:
- type
- title
- created
- updated
- sources
- related

Optional metadata:
- status
- ownership
- confidence
- tags
- domain

## Ingest workflow

When ingesting a source:
1. Read the source.
2. Classify entities before writing pages.
3. Read master-index.md and relevant existing wiki pages.
4. Discover connections to existing domains, concepts, projects, people, decisions, and patterns.
5. Extract useful claims, entities, concepts, projects, people, decisions, questions, and patterns.
6. Update existing pages when they fit.
7. Create new pages only when needed.
8. Add related links near the top of every updated page.
9. Add bidirectional links for important relationships.
10. Update domain index pages.
11. Update wiki/_system/link-graph.md when important relationships change.
12. Update wiki/master-index.md with domains first.
13. Append to wiki/log.md.

## Ingest Tracking

Every raw source must be tracked after ingest.

Track:
- source path
- source hash
- first ingested date
- last ingested date
- created wiki pages
- updated wiki pages
- related domains
- source page

The CLI maintains .brain/ingest-ledger.json and wiki/_system/ingest-ledger.md.

## Ingest All

The CLI supports brain ingest-all.

This command scans raw/ and ingests only sources that have not been processed before.

Use the ingest ledger to avoid duplicate work.

A source is new when:
- its path does not exist in .brain/ingest-ledger.json

A source is changed when:
- its path exists but its content hash is different

After ingesting, update:
- .brain/ingest-ledger.json
- wiki/_system/ingest-ledger.md
- wiki/log.md
- wiki/master-index.md

## Linking Standard

The wiki must be interconnected.

Every durable page should include:
- source links
- related links
- links to parent domain
- links to connected projects, concepts, decisions, or patterns when useful

When adding a link from one important page to another, consider whether the target page should also link back.

Avoid weak links.
Do not link every mention.
Only link relationships that help future navigation or synthesis.

## Ask workflow

When answering a question:
1. Read wiki/master-index.md first.
2. Read relevant wiki pages.
3. Use raw/ only when the wiki lacks enough context.
4. Answer clearly.
5. If the answer is one-off, save it to output/answers/ when requested.
6. If the answer creates durable knowledge, integrate it into wiki/.

## Output Folder

output/ is for generated artifacts and deliverables.

Use output/ when creating:
- reports
- briefs
- exports
- summaries
- one-off answers
- diagrams
- slides
- generated specs

Do not treat output/ as the source of truth.
If an output file contains durable knowledge, also integrate the durable parts into wiki/.

## Safety

Never delete files by default.
Never edit raw/.
Prefer small, direct wiki updates.
Use Git for history and rollback when available.
Write uncertainty clearly.
`;

export function masterIndexTemplate() {
  return `# Master Index

## Domains

## Projects

## People

Only real people or collaborators go here.

## Concepts

## Recent source pages

## Patterns

## Decisions

## Reflections

## System

- [[_system/ingest-ledger]]
- [[_system/link-graph]]
- [[_system/aliases]]

## Open questions
`;
}

export function logTemplate() {
  return `# Log

## ${dateStamp()} — init: Brain

Summary:
Initialized the Brain vault.
`;
}
