import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Checkbox,
  Group,
  Modal,
  Select,
  Stack,
  Text,
  Textarea,
  TextInput,
} from "@mantine/core";
import api from "@/lib/api-client";
import type { IPage } from "@/features/page/types/page.types";

const fields = {
  name: "姓名",
  role: "身份或职称",
  research: "研究方向",
  intro: "简介",
};
type Field = keyof typeof fields;
type Profile = Record<Field, string> & {
  avatarId: string | null;
  selected: string[];
};
type Settings = {
  group: string;
  profile: Profile | null;
  candidate: boolean;
  images: { id: string; fileName: string }[];
};
type PublicMember = {
  id: string;
  group: string;
  title: string;
  role?: string;
  research?: string;
  intro?: string;
  avatar?: string;
  body: string;
};

export function MemberDisplay({ page }: { page: IPage }) {
  const [opened, setOpened] = useState(false);
  return (
    <>
      <Button size="xs" variant="subtle" onClick={() => setOpened(true)}>
        {page.labCandidate ? "成员资料 · 官网候选" : "成员资料与公开范围"}
      </Button>
      <Modal
        opened={opened}
        onClose={() => setOpened(false)}
        title="成员资料与公开范围"
        size="lg"
      >
        {opened && <MemberSettings page={page} />}
      </Modal>
    </>
  );
}

function MemberSettings({ page }: { page: IPage }) {
  const { data, isError } = useQuery({
    queryKey: ["lab-member", page.id],
    queryFn: async () =>
      (await api.post<Settings>("/pages/lab/member", { pageId: page.id })).data,
    gcTime: 0,
  });
  if (isError)
    return <Alert color="red">无法读取成员资料，请检查页面层级和权限。</Alert>;
  if (!data) return <Text>正在读取成员资料…</Text>;
  return <MemberForm page={page} settings={data} />;
}

function MemberForm({ page, settings }: { page: IPage; settings: Settings }) {
  const client = useQueryClient();
  const [profile, setProfile] = useState<Profile>(
    settings.profile ?? {
      name: page.title ?? "",
      role: "",
      research: "",
      intro: "",
      avatarId: null,
      selected: [],
    },
  );
  const [preview, setPreview] = useState<PublicMember>();
  const [saved, setSaved] = useState(false);
  const save = useMutation({
    mutationFn: async () => {
      const candidate = profile.selected.length > 0;
      await api.post("/pages/lab/member/save", {
        pageId: page.id,
        ...profile,
        candidate,
      });
      setSaved(true);
      for (const key of [page.id, page.slugId]) {
        void client.invalidateQueries({ queryKey: ["pages", key] });
      }
      if (candidate) {
        const response = await api.post<PublicMember>(
          "/pages/lab/member/export",
          { pageId: page.id },
        );
        setPreview(response.data);
      }
    },
  });

  function change(patch: Partial<Profile>) {
    setPreview(undefined);
    setSaved(false);
    save.reset();
    setProfile({ ...profile, ...patch });
  }

  function toggle(field: string, enabled: boolean) {
    const selected = enabled
      ? [...new Set([...profile.selected, "name", field])]
      : field === "name"
        ? []
        : profile.selected.filter((key) => key !== field);
    change({ selected });
  }

  const candidate = profile.selected.length > 0;
  return (
    <Stack gap="sm">
      <Text size="sm">
        分组：{settings.group}
        。勾选后，姓名和分组将一同展示。取消姓名可撤销全部选择。
      </Text>
      <Stack
        gap="sm"
        style={{ pointerEvents: save.isPending ? "none" : undefined }}
      >
        {(Object.keys(fields) as Field[]).map((field) => {
          const Input =
            field === "intro" || field === "research" ? Textarea : TextInput;
          return (
            <Group key={field} align="end" wrap="nowrap">
              <Input
                style={{ flex: 1 }}
                label={fields[field]}
                value={profile[field]}
                maxLength={
                  { name: 100, role: 100, research: 500, intro: 2000 }[field]
                }
                disabled={save.isPending}
                onChange={(e) => change({ [field]: e.currentTarget.value })}
              />
              <Checkbox
                mb="xs"
                label="公开"
                aria-label={`公开${fields[field]}`}
                checked={profile.selected.includes(field)}
                disabled={save.isPending || !profile[field].trim()}
                onChange={(e) => toggle(field, e.currentTarget.checked)}
              />
            </Group>
          );
        })}
        <Group align="end" wrap="nowrap">
          <Select
            style={{ flex: 1 }}
            label="头像"
            placeholder="先在本页上传图片"
            data={settings.images.map((image) => ({
              value: image.id,
              label: image.fileName,
            }))}
            value={profile.avatarId}
            clearable
            disabled={save.isPending}
            onChange={(avatarId) =>
              change({
                avatarId,
                selected: avatarId
                  ? profile.selected
                  : profile.selected.filter((field) => field !== "avatar"),
              })
            }
          />
          <Checkbox
            mb="xs"
            label="公开"
            aria-label="公开头像"
            disabled={save.isPending || !profile.avatarId}
            checked={profile.selected.includes("avatar")}
            onChange={(e) => toggle("avatar", e.currentTarget.checked)}
          />
        </Group>
        <Text size="xs" c="dimmed">
          仅限本页的 PNG、JPEG、WebP 图片，最大 2 MiB。
        </Text>
        <Checkbox
          label="公开主页正文（纯文本）"
          disabled={save.isPending}
          checked={profile.selected.includes("body")}
          onChange={(e) => toggle("body", e.currentTarget.checked)}
        />
      </Stack>
      <Text size="sm" c="dimmed">
        保存只更新内部候选设置。请核对预览后再下载单人数据。
      </Text>
      <Button
        loading={save.isPending}
        disabled={!profile.name.trim()}
        onClick={() => save.mutate()}
      >
        {candidate ? "保存并预览" : "保存为内部资料"}
      </Button>
      {save.isError && (
        <Alert color="red">
          {saved
            ? "设置已保存，预览失败。请检查头像和正文。"
            : "保存失败，请检查资料和权限。"}
        </Alert>
      )}
      {saved && !candidate && (
        <Text size="sm">已保存，当前人员未列为官网候选。</Text>
      )}
      {preview && (
        <Stack gap="xs">
          <Text fw={600}>公开预览 · {preview.group}</Text>
          {preview.avatar && (
            <img
              width="96"
              height="96"
              style={{ objectFit: "cover" }}
              src={preview.avatar}
              alt={preview.title}
            />
          )}
          <Text fw={600}>{preview.title}</Text>
          {[preview.role, preview.research, preview.intro, preview.body].map(
            (text, index) =>
              text && (
                <Text
                  key={index}
                  style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
                >
                  {text}
                </Text>
              ),
          )}
          <Button
            component="a"
            variant="light"
            download={`member-${preview.id}.json`}
            href={`data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(preview))}`}
          >
            下载该成员的公开数据
          </Button>
        </Stack>
      )}
    </Stack>
  );
}
