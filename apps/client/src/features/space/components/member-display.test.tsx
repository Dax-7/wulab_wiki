import { MantineProvider } from "@mantine/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeAll, expect, it, vi } from "vitest";
import api from "@/lib/api-client";
import type { IPage } from "@/features/page/types/page.types";
import { MemberDisplay } from "./member-display";

vi.mock("@/lib/api-client", () => ({ default: { post: vi.fn() } }));

beforeAll(() => {
  window.matchMedia ??= (media) => ({
    media,
    matches: false,
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent: () => false,
  });
  HTMLElement.prototype.scrollIntoView ??= () => {};
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
it("downloads the preview for only the selected person and clears it when the selection changes", async () => {
  const page = { id: "person-a", slugId: "a", title: "Teacher A" } as IPage;
  const result = {
    id: page.id,
    title: page.title,
    group: "Teachers",
    body: "",
    research: "Edge AI",
  };
  vi.mocked(api.post)
    .mockResolvedValueOnce({
      data: { group: "Teachers", profile: null, images: [], candidate: false },
    })
    .mockResolvedValueOnce({ data: { candidate: true } })
    .mockResolvedValueOnce({ data: result });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MantineProvider env="test">
        <MemberDisplay page={page} />
      </MantineProvider>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByText("成员资料与公开范围"));
  fireEvent.change(await screen.findByLabelText("研究方向"), {
    target: { value: "Edge AI" },
  });
  fireEvent.click(screen.getByLabelText("公开研究方向"));
  fireEvent.click(screen.getByText("保存并预览"));
  const link = await screen.findByRole("link", {
    name: "下载该成员的公开数据",
  });
  expect(api.post).toHaveBeenCalledWith(
    "/pages/lab/member/save",
    expect.objectContaining({
      pageId: page.id,
      candidate: true,
      selected: ["name", "research"],
    }),
  );
  const encoded = link.getAttribute("href")!.split(",")[1];
  expect(JSON.parse(decodeURIComponent(encoded))).toEqual(result);
  fireEvent.click(screen.getByLabelText("公开姓名"));
  await waitFor(() => expect(screen.queryByRole("link")).toBeNull());
  expect(screen.getByText("保存为内部资料")).toBeTruthy();
});
