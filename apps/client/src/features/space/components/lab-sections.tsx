import { MemberDisplay } from "./member-display";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Anchor, Badge, Button, Menu, SimpleGrid, Stack } from "@mantine/core";
import { useAtomValue } from "jotai";
import { Link } from "react-router-dom";
import api from "@/lib/api-client";
import { userAtom } from "@/features/user/atoms/current-user-atom";
import { buildPageUrl } from "@/features/page/page.utils";
import type { IPage } from "@/features/page/types/page.types";
import type { ISpace } from "../types/space.types";

type Entry = Pick<
  IPage,
  "id" | "slugId" | "title" | "parentPageId" | "labSection"
>;

function useLabAdmin() {
  const user = useAtomValue(userAtom);
  return user?.role === "admin" || user?.role === "owner";
}

function useOverview(space: ISpace) {
  return useQuery({
    queryKey: ["lab-overview", space.id],
    enabled: !space.isPersonal,
    staleTime: 30_000,
    queryFn: async () => {
      const response = await api.post<Entry[]>("/pages/lab/overview", {
        spaceId: space.id,
      });
      return response.data;
    },
  });
}

export function LabSetup({ space }: { space: ISpace }) {
  const admin = useLabAdmin();
  const client = useQueryClient();
  const { data } = useOverview(space);
  const initialize = useMutation({
    mutationFn: () => api.post("/pages/lab/initialize", { spaceId: space.id }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["lab-overview", space.id] });
      client.invalidateQueries({ queryKey: ["root-sidebar-pages", space.id] });
    },
  });

  if (
    !admin ||
    space.membership?.role !== "admin" ||
    space.archivedAt ||
    space.isPublished ||
    data?.length !== 0
  ) {
    return null;
  }
  return (
    <Button
      variant="light"
      size="xs"
      loading={initialize.isPending}
      onClick={() => {
        if (
          window.confirm("在当前空间创建五个固定栏目？栏目根页仅管理员可编辑。")
        ) {
          initialize.mutate();
        }
      }}
    >
      初始化实验室栏目
    </Button>
  );
}

export function LabOverview({ space }: { space: ISpace }) {
  const { data } = useOverview(space);
  if (!data?.length) return null;
  const link = (page: Entry) =>
    buildPageUrl(space.slug, page.slugId, page.title);
  return (
    <SimpleGrid cols={{ base: 1, sm: 2 }} mb="xl">
      {data
        .filter((page) => page.labSection)
        .map((section) => (
          <Stack key={section.id} gap="xs">
            <Anchor component={Link} to={link(section)} fw={600}>
              {section.title}
            </Anchor>
            {data
              .filter((page) => page.parentPageId === section.id)
              .map((page) => (
                <Anchor
                  key={page.id}
                  component={Link}
                  to={link(page)}
                  size="sm"
                >
                  {page.title || "无标题"}
                </Anchor>
              ))}
          </Stack>
        ))}
    </SimpleGrid>
  );
}

export function LabDisplay({ page }: { page: IPage }) {
  const admin = useLabAdmin();
  const client = useQueryClient();
  const update = useMutation({
    mutationFn: (settings: { featured: boolean; candidate: boolean }) =>
      api.post("/pages/lab/display", { pageId: page.id, ...settings }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["pages", page.slugId] });
      client.invalidateQueries({ queryKey: ["pages", page.id] });
      client.invalidateQueries({ queryKey: ["lab-overview", page.spaceId] });
    },
  });
  if (page.labSection) return <Badge variant="light">固定栏目</Badge>;
  if (
    page.labTeamMember &&
    !page.isBase &&
    admin &&
    page.permissions?.canEdit &&
    !page.deletedAt
  ) {
    return <MemberDisplay key={page.id} page={page} />;
  }
  if (!page.labParent) return null;
  const featured = !!page.labFeatured;
  const candidate = !!page.labCandidate;
  const label = featured ? "概览展示" : "未在概览展示";
  if (!admin || !page.permissions?.canEdit)
    return <Badge variant="light">{label}</Badge>;
  return (
    <Menu position="bottom-end">
      <Menu.Target>
        <Button size="xs" variant="subtle" loading={update.isPending}>
          {label}
          {candidate && "  · 官网候选"}
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item
          onClick={() => update.mutate({ featured: !featured, candidate })}
        >
          {featured ? "从空间概览移除" : "在空间概览展示"}
        </Menu.Item>
        {!page.labTeamGroup && (
          <Menu.Item
            onClick={() => update.mutate({ featured, candidate: !candidate })}
          >
            {candidate ? "取消官网候选" : "标记为官网候选"}
          </Menu.Item>
        )}
        <Menu.Label>
          {page.labTeamGroup
            ? "请在分组下逐人设置公开内容"
            : "候选页面仍限内部访问"}
        </Menu.Label>
      </Menu.Dropdown>
    </Menu>
  );
}
