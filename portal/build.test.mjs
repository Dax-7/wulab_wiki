import test from "node:test";
import assert from "node:assert/strict";
import { posix } from "node:path";
import { render } from "./build.mjs";

const data = {
  wiki: "https://wiki.example.org",
  intro: "WULAB",
  sections: {
    news: [
      { id: "first", date: "2026-11-01", title: "First", body: "Text" },
      {
        id: "latest",
        date: "2027-01-01",
        title: "Latest",
        body: "<script>alert(1)</script>",
        source: "/s/lab/p/news-AbC1234567",
        internalNotes: "private",
      },
    ],
  },
};

test("all navigation targets exist and the latest news comes first", () => {
  const pages = render(data);
  const home = pages.get("index.html");
  assert.ok(home.indexOf("Latest") < home.indexOf("First"));
  for (const [path, html] of pages) {
    for (const [, href] of html.matchAll(/href="([^"]+)"/g)) {
      if (href.startsWith("https://") || href.endsWith("style.css")) continue;
      assert.ok(pages.has(posix.join(posix.dirname(path), href)), href);
    }
  }
});

test("only mapped pages link to Docmost and private fields are omitted", () => {
  const pages = render(data);
  const page = pages.get("news/latest.html");
  assert.ok(page.includes("https://wiki.example.org/s/lab/p/news-AbC1234567"));
  assert.ok(page.includes("https://wiki.example.org/login"));
  assert.doesNotMatch(page, /<script>|private/);
  assert.doesNotMatch(pages.get("news/first.html"), /编辑本页/);
});

test("reject unsafe routes and invalid origins", () => {
  assert.throws(() => render({ ...data, wiki: "javascript:alert(1)" }));
  for (const field of [{ id: "../hidden" }, { source: "//outside.example" }]) {
    const entry = { ...data.sections.news[0], ...field };
    assert.throws(() => render({ ...data, sections: { news: [entry] } }));
  }
});

test("team pages render only exported people and their selected fields", () => {
  const member = {
    id: "teacher-a",
    title: "Teacher A",
    group: "老师",
    body: "",
    research: "Edge AI",
    avatar: "data:image/png;base64,iVBORw0KGgo=",
  };
  const pages = render({ ...data, sections: { team: [member] } });
  const html = pages.get("team/index.html");
  assert.match(html, /老师/);
  assert.match(html, /Teacher A/);
  assert.match(html, /Edge AI/);
  assert.match(html, /data:image\/png/);
  assert.ok(pages.has("team/teacher-a.html"));
  assert.ok(!pages.has("team/teacher-b.html"));
  assert.doesNotMatch([...pages.values()].join(""), /Teacher B|private-avatar/);
  assert.throws(() =>
    render({
      ...data,
      sections: { team: [{ ...member, avatar: "https://private.example" }] },
    }),
  );
});
