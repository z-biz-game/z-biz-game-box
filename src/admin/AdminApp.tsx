import { useEffect, useState } from "react";
import { App as AntApp, Button, Card, Form, Input, Spin, Tabs, Tag, Typography } from "antd";

import { adminApi, adminToken, AdminApiError, type AdminUser } from "../adminApi";
import { AccountsPanel } from "./AccountsPanel";
import { ConfigPanel } from "./ConfigPanel";
import { GamesPanel } from "./GamesPanel";
import { StatusPanel } from "./StatusPanel";
import "./AdminApp.css";

function AdminShell() {
  const { message } = AntApp.useApp();
  const [me, setMe] = useState<AdminUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [logging, setLogging] = useState(false);
  const [loginForm] = Form.useForm();

  useEffect(() => {
    (async () => {
      if (!adminToken.get()) {
        setChecking(false);
        return;
      }
      try {
        const data = await adminApi.me();
        setMe(data.user);
      } catch {
        adminToken.clear();
      } finally {
        setChecking(false);
      }
    })();
  }, []);

  const login = async () => {
    try {
      const v = await loginForm.validateFields();
      setLogging(true);
      const data = await adminApi.login(v.username, v.password);
      adminToken.set(data.token);
      setMe(data.user);
      message.success(`欢迎，${data.user.username}`);
    } catch (e) {
      if (e && typeof e === "object" && "errorFields" in e) return;
      message.error(e instanceof Error ? e.message : String(e));
    } finally {
      setLogging(false);
    }
  };

  const logout = async () => {
    try {
      await adminApi.logout();
    } catch (e) {
      if (!(e instanceof AdminApiError)) message.warning("服务端未确认退出，本地登录态已清除");
    }
    adminToken.clear();
    setMe(null);
  };

  const onUnauthorized = () => {
    adminToken.clear();
    setMe(null);
    message.warning("登录已过期，请重新登录");
  };

  if (checking) {
    return (
      <div className="admin-center">
        <Spin size="large" />
      </div>
    );
  }

  if (!me) {
    return (
      <div className="admin-login">
        <Card title="游戏盒子 · 管理端" style={{ width: 380 }}>
          <Typography.Paragraph type="secondary" style={{ marginBottom: 16 }}>
            管理游戏上架 / 排序 / 站点外观 / 账号与部署状态。用户端在 <a href="/">/</a>。
          </Typography.Paragraph>
          <Form form={loginForm} layout="vertical" onFinish={() => void login()}>
            <Form.Item name="username" label="用户名" rules={[{ required: true, message: "请输入用户名" }]}>
              <Input autoComplete="username" autoFocus />
            </Form.Item>
            <Form.Item name="password" label="密码" rules={[{ required: true, message: "请输入密码" }]}>
              <Input.Password autoComplete="current-password" />
            </Form.Item>
            <Button type="primary" htmlType="submit" block loading={logging}>
              登录
            </Button>
          </Form>
        </Card>
      </div>
    );
  }

  const readOnly = me.role !== "admin";

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div>
          <strong className="admin-title">游戏盒子 · 管理端</strong>
          <Tag color={readOnly ? "default" : "volcano"} style={{ marginLeft: 10 }}>
            {readOnly ? "只读" : "管理员"} · {me.username}
          </Tag>
        </div>
        <div className="admin-header__right">
          <Button size="small" href="/" target="_blank">
            打开用户端
          </Button>
          <Button size="small" onClick={() => void logout()}>
            退出登录
          </Button>
        </div>
      </header>
      <main className="admin-main">
        <Tabs
          defaultActiveKey="games"
          items={[
            { key: "games", label: "游戏管理", children: <GamesPanel onUnauthorized={onUnauthorized} readOnly={readOnly} /> },
            { key: "config", label: "站点配置", children: <ConfigPanel onUnauthorized={onUnauthorized} readOnly={readOnly} /> },
            { key: "status", label: "部署与状态", children: <StatusPanel onUnauthorized={onUnauthorized} /> },
            { key: "accounts", label: "账号管理", children: <AccountsPanel me={me} onUnauthorized={onUnauthorized} /> },
          ]}
        />
      </main>
    </div>
  );
}

export function AdminApp() {
  return (
    <AntApp>
      <AdminShell />
    </AntApp>
  );
}
