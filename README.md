<div align="center">
    <h1><b>WuLab Wiki</b></h1>
    <p>
        Open-source collaborative wiki and documentation software.
        <br />
        <a href="https://docmost.com"><strong>Website</strong></a> |
        <a href="https://docmost.com/docs"><strong>Documentation</strong></a> |
        <a href="https://twitter.com/DocmostHQ"><strong>Twitter / X</strong></a>
    </p>
</div>
<br />

<p align="center">
<img alt="editor" src="https://docmost.com/screenshots/editor.png" width="70%">
</p>

## Community development snapshot

This independent snapshot is based on Docmost v0.99.0 (79370512). It excludes the enterprise source directories and the enterprise submodule. The server uses its self-hosted community fallback. The client disables paid integrations and uses local compatibility adapters in \`apps/client/src/community.ts\`.

Use Node.js 26 and pnpm 12.21.0. Install with \`pnpm install --frozen-lockfile\`, build the shared packages with \`pnpm --filter "./packages/*" run build\`, then run \`pnpm dev\` with a local environment based on \`.env.example\` and separate PostgreSQL and Redis instances. Use \`docker build -t wulab-wiki:dev .\` to build this source. The upstream Compose file references an official image rather than the local build.

## Getting started

To get started with Docmost, please refer to our [documentation](https://docmost.com/docs) or try our [cloud version](https://docmost.com/pricing) .

## Features

- Real-time collaboration
- Spaces
- Permissions management
- Groups
- Nested pages with drag-and-drop
- Tables (resizable columns, merged cells, header rows and cell colors)
- Diagrams (Draw.io, Excalidraw and Mermaid)
- Math equations (KaTeX)
- Callouts and toggle blocks
- Synced blocks
- Page labels
- Comments with resolvable threads
- Page history
- Public sharing
- Search
- File attachments
- Embeds (Airtable, Loom, Miro and more)
- Import and export (Markdown, HTML, ZIP and Notion import)
- Print to PDF
- @mentions for people and pages
- Markdown and keyboard shortcuts
- Dark mode
- Default viewing or editing mode for pages
- Translations (12+ languages)

### Screenshots

<p align="center">
<img alt="home" src="https://docmost.com/screenshots/home.png" width="70%">

</p>

### License
Docmost core is licensed under the open-source AGPL 3.0 license.
### Contributing

See the [development documentation](https://docmost.com/docs/self-hosting/development)

## Thanks
Special thanks to;

<img width="100" alt="Crowdin" src="https://github.com/user-attachments/assets/a6c3d352-e41b-448d-b6cd-3fbca3109f07" />

[Crowdin](https://crowdin.com/) for providing access to their localization platform.


<img width="48" alt="Algolia-mark-square-white" src="https://github.com/user-attachments/assets/6ccad04a-9589-4965-b6a1-d5cb1f4f9e94" />

[Algolia](https://www.algolia.com/) for providing full-text search to the docs.

