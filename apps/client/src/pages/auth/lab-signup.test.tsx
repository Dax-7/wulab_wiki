import { MantineProvider } from "@mantine/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeAll, expect, it, vi } from "vitest";
import api from "@/lib/api-client";
import LabSignup from "./lab-signup";
import { login } from "@/features/auth/services/auth-service";

vi.mock("@/lib/api-client", () => ({ default: { post: vi.fn() } }));
vi.mock("@/features/auth/hooks/use-redirect-if-authenticated", () => ({
  useRedirectIfAuthenticated: vi.fn(),
}));
vi.mock("@/features/auth/components/auth-layout", () => ({
  AuthLayout: ({ children }) => children,
}));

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

it("submits a shared link with just the name and password and reports duplicate names", async () => {
  const token = "a".repeat(64);
  vi.mocked(api.post).mockRejectedValueOnce({ response: { status: 409 } });
  render(
    <MemoryRouter initialEntries={[`/signup#${token}`]}>
      <QueryClientProvider client={new QueryClient()}>
        <MantineProvider env="test">
          <LabSignup />
        </MantineProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText(/^姓名/), {
    target: { value: "张三" },
  });
  fireEvent.change(screen.getByLabelText(/^密码/), {
    target: { value: "test-password" },
  });
  fireEvent.click(screen.getByText("注册并进入"));
  await waitFor(() =>
    expect(api.post).toHaveBeenCalledWith("/auth/lab-signup", {
      name: "张三",
      password: "test-password",
      token,
    }),
  );
  expect(await screen.findByText(/该姓名已注册/)).toBeTruthy();
});

it("uses username login for members and email login for existing accounts", async () => {
  vi.mocked(api.post).mockResolvedValue({ data: {} });
  await login({ email: "张三", password: "test-password" });
  expect(api.post).toHaveBeenLastCalledWith("/auth/login", {
    username: "张三",
    password: "test-password",
  });
  await login({ email: "owner@example.org", password: "test-password" });
  expect(api.post).toHaveBeenLastCalledWith("/auth/login", {
    email: "owner@example.org",
    password: "test-password",
  });
});
