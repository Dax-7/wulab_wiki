import {
  mkdir,
  mkdtemp,
  readFile,
  copyFile,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const directory = fileURLToPath(new URL(".", import.meta.url));
const sections = {
  about: "实验室简介",
  news: "最新动态",
  team: "团队成员",
  research: "论文与成果",
  guide: "实验室指南",
};

function escape(value) {
  if (typeof value !== "string") throw new Error("Expected plain text");
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function wikiOrigin(value, preview) {
  const url = new URL(value);
  if (
    url.origin !== value ||
    (url.protocol !== "https:" &&
      !(preview && url.origin === "http://127.0.0.1:8083"))
  ) {
    throw new Error("Use a HTTPS Docmost origin without a path");
  }
  return url.origin;
}

function editLink(wiki, source) {
  if (!source) return "";
  if (!/^\/s\/[a-zA-Z0-9_-]+\/p\/[a-zA-Z0-9_-]+$/.test(source)) {
    throw new Error("Invalid Docmost page path");
  }
  return `<a class="edit" href="${wiki}${source}">编辑本页 ↗</a>`;
}

function memberDetails(item) {
  const avatar = item.avatar
    ? `<img class="avatar" src="${escape(item.avatar)}" alt="" width="88" height="88">`
    : "";
  if (
    item.avatar &&
    !/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/]+={0,2}$/.test(
      item.avatar,
    )
  ) {
    throw new Error("Invalid member avatar");
  }
  return `<div class="member">${avatar}<div>
    <strong>${escape(item.title)}</strong>
    ${item.role ? `<div>${escape(item.role)}</div>` : ""}
    ${item.research ? `<div>${escape(item.research)}</div>` : ""}
  </div></div>`;
}

function teamList(items) {
  const groups = new Map();
  for (const item of items) {
    const group = item.group || "团队成员";
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(item);
  }
  return [...groups]
    .map(
      ([group, people]) => `<section class="team-group">
    <h2>${escape(group)}</h2>
    ${people
      .map(
        (person) => `<a class="row" href="${person.id}.html">
      ${memberDetails(person)}<span aria-hidden="true">↗</span>
    </a>`,
      )
      .join("")}
  </section>`,
    )
    .join("");
}

function list(items, prefix) {
  if (!items.length) return '<p class="empty">暂无公开内容</p>';
  return items
    .map(
      (item) => `<a class="row" href="${prefix}${item.id}.html">
    ${item.date ? `<time>${escape(item.date)}</time>` : ""}
    <span>${escape(item.title)}</span><span aria-hidden="true">↗</span>
  </a>`,
    )
    .join("");
}

export function render(data, preview = false) {
  const wiki = wikiOrigin(data.wiki, preview);
  const pages = new Map();
  const nav = Object.entries(sections);
  function page(path, title, content, active, prefix) {
    const links = nav
      .map(
        ([id, name]) =>
          `<a href="${prefix}${id}/index.html"${id === active ? ' aria-current="page"' : ""}>${name}</a>`,
      )
      .join("");
    pages.set(
      path,
      `<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)} · WULAB</title><link rel="stylesheet" href="${prefix}style.css"></head>
<body>
<header><div class="wrap bar">
<a class="logo" href="${prefix}index.html">WU<span>LAB</span></a>
<nav aria-label="主导航">${links}</nav>
<a class="login" href="${wiki}/login">成员登录 ↗</a>
</div></header>
<main class="wrap">${content}</main>
<footer class="wrap">WULAB · 嵌入式系统与端侧 AI${preview ? "　/　示例内容，仅供预览" : ""}</footer>
</body></html>`,
    );
  }

  const items = {};
  for (const [id, name] of nav) {
    const entries = data.sections[id] ?? [];
    const used = new Set();
    for (const item of entries) {
      if (
        typeof item.id !== "string" ||
        !/^[a-z0-9][a-z0-9-]*$/.test(item.id) ||
        item.id === "index" ||
        used.has(item.id)
      )
        throw new Error("Invalid or duplicate public ID");
      used.add(item.id);
      if (id === "news" && !/^\d{4}-\d{2}-\d{2}$/.test(item.date))
        throw new Error("Missing news date");
      const body = escape(item.body)
        .split("\n")
        .map((line) => `<p>${line}</p>`)
        .join("");
      page(
        `${id}/${item.id}.html`,
        item.title,
        `<article>
        <a class="back" href="index.html">← ${name}</a>
        ${id === "team" ? memberDetails(item) : `<h1>${escape(item.title)}</h1>`}
        ${id === "team" && item.intro ? `<p>${escape(item.intro)}</p>` : ""}
        ${item.date ? `<time>${escape(item.date)}</time>` : ""}
        ${body}${editLink(wiki, item.source)}
      </article>`,
        id,
        "../",
      );
    }
    items[id] = [...entries].sort((a, b) =>
      (b.date ?? "").localeCompare(a.date ?? ""),
    );
    page(
      `${id}/index.html`,
      name,
      `<section class="column"><h1>${name}</h1>
      ${id === "team" && entries.length ? teamList(entries) : list(items[id], "")}</section>`,
      id,
      "../",
    );
  }
  page(
    "index.html",
    "首页",
    `<section class="hero">
    <div><p class="eyebrow">EMBEDDED SYSTEMS &amp; EDGE AI</p>
    <h1>嵌入式系统与端侧 AI</h1><p class="intro">${escape(data.intro)}</p>
    <a class="edit" href="about/index.html">了解实验室 →</a></div>
    <div class="circuit" aria-hidden="true"><div class="chip">WU</div></div>
  </section>
  <section class="news"><div class="heading"><h2>最新动态</h2>
    <a href="news/index.html">查看全部 →</a></div>
    ${list(items.news.slice(0, 3), "news/")}</section>`,
    "",
    "",
  );
  return pages;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const preview = !process.argv[2];
  const input = preview ? join(directory, "preview.json") : process.argv[2];
  const pages = render(JSON.parse(await readFile(input, "utf8")), preview);
  await mkdir(join(directory, "dist"), { recursive: true });
  const output = await mkdtemp(
    join(directory, preview ? "dist/preview-" : "dist/site-"),
  );
  await copyFile(join(directory, "style.css"), join(output, "style.css"));
  for (const [path, html] of pages) {
    const file = join(output, path);
    await mkdir(join(file, ".."), { recursive: true });
    await writeFile(file, html);
  }
  console.log(join(output, "index.html"));
}
