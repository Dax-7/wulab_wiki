import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Container,
  PasswordInput,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useMutation } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";
import api from "@/lib/api-client";
import { AuthLayout } from "@/features/auth/components/auth-layout";
import classes from "@/features/auth/components/auth.module.css";
import { useRedirectIfAuthenticated } from "@/features/auth/hooks/use-redirect-if-authenticated";
import APP_ROUTE from "@/lib/app-route";

export default function LabSignup() {
  useRedirectIfAuthenticated();
  const token = useLocation().hash.slice(1);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const signup = useMutation({
    mutationFn: () =>
      api.post("/auth/lab-signup", { name: name.trim(), password, token }),
    onSuccess: () => window.location.replace(APP_ROUTE.HOME),
  });
  const invalid = !/^[a-f0-9]{64}$/.test(token);
  const errorStatus = (signup.error as { response?: { status: number } } | null)
    ?.response?.status;
  return (
    <AuthLayout>
      <Container size={420} className={classes.container}>
        <Box p="xl" className={classes.containerBox}>
          <Title order={1} size="h2" ta="center" mb="md">
            加入 WL-wiki
          </Title>
          {invalid ? (
            <Alert color="red">请使用管理员提供的完整注册链接。</Alert>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (!signup.isPending) signup.mutate();
              }}
            >
              <Stack>
                <TextInput
                  label="姓名"
                  description="姓名就是登录账号，重名时请加年级区分。"
                  autoComplete="username"
                  required
                  minLength={2}
                  maxLength={40}
                  value={name}
                  onChange={(event) => setName(event.currentTarget.value)}
                />
                <PasswordInput
                  label="密码"
                  description="至少 8 个字符"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={70}
                  value={password}
                  onChange={(event) => setPassword(event.currentTarget.value)}
                />
                <Text size="sm" c="dimmed">
                  提交后直接加入工作区。请记住密码，姓名账号无法通过邮箱找回。
                </Text>
                {signup.isError && (
                  <Alert color="red">
                    {errorStatus === 409
                      ? "该姓名已注册，请在姓名后加年级区分。"
                      : errorStatus === 403
                        ? "注册链接无效或已停用。"
                        : "注册失败，请检查姓名、密码和网络。"}
                  </Alert>
                )}
                <Button
                  type="submit"
                  loading={signup.isPending}
                  disabled={name.trim().length < 2}
                >
                  注册并进入
                </Button>
              </Stack>
            </form>
          )}
        </Box>
      </Container>
    </AuthLayout>
  );
}
