import { useState } from "react";
import {
  Alert,
  Button,
  Group,
  Modal,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { useClipboard } from "@/hooks/use-clipboard";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api-client";

type LinkState = { enabled: boolean; token: string | null };

export function LabSignupLink({ workspaceId }: { workspaceId: string }) {
  const [opened, setOpened] = useState(false);
  const [url, setUrl] = useState("");
  const clipboard = useClipboard();
  const client = useQueryClient();
  const status = useQuery({
    queryKey: ["lab-signup-link", workspaceId],
    queryFn: async () =>
      (await api.post<LinkState>("/auth/lab-signup/status")).data,
    enabled: opened,
    gcTime: 0,
  });
  const change = useMutation({
    mutationFn: async (enabled: boolean) =>
      (await api.post<LinkState>("/auth/lab-signup/link", { enabled })).data,
    onSuccess: ({ enabled, token }) => {
      clipboard.reset();
      client.setQueryData(["lab-signup-link", workspaceId], { enabled });
      setUrl(token ? `${window.location.origin}/signup#${token}` : "");
    },
  });
  const enabled = status.data?.enabled;
  return (
    <>
      <Button variant="light" onClick={() => setOpened(true)}>
        共享注册链接
      </Button>
      <Modal
        opened={opened}
        onClose={() => setOpened(false)}
        title="共享注册链接"
      >
        <Stack>
          <Text size="sm">
            同一链接可供多人注册。填写姓名和密码后立即成为普通成员，可在成员列表核对或停用账号。
          </Text>
          {status.isError || change.isError ? (
            <Alert color="red">操作失败，请检查权限和连接。</Alert>
          ) : null}
          {url && enabled && (
            <TextInput
              label="注册链接"
              readOnly
              value={url}
              onFocus={(e) => e.currentTarget.select()}
            />
          )}
          {enabled && (
            <Text size="sm" c="dimmed">
              链接已启用。重新生成会使旧链接失效，已注册账号仍可使用。
            </Text>
          )}
          <Group>
            {url && enabled && (
              <Button onClick={() => clipboard.copy(url)}>
                {clipboard.copied ? "已复制" : "复制链接"}
              </Button>
            )}
            <Button
              variant="light"
              disabled={!status.data || change.isPending}
              onClick={() => {
                if (
                  !enabled ||
                  window.confirm("重新生成后旧链接会失效，继续吗？")
                )
                  change.mutate(true);
              }}
            >
              {enabled ? "重新生成" : "生成链接"}
            </Button>
            {enabled && (
              <Button
                variant="subtle"
                color="red"
                disabled={change.isPending}
                onClick={() => change.mutate(false)}
              >
                停用链接
              </Button>
            )}
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
