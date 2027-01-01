import { useEffect, useState } from "react";
import { App as AntApp, Button, Form, Input, Modal, Popconfirm, Select, Space, Table, Tag } from "antd";
import { PlusOutlined } from "@ant-design/icons";

import { adminApi, AdminApiError, type AdminAccount, type AdminUser } from "../adminApi";

interface Props {
  me: AdminUser;
  onUnauthorized: () => void;
}

export function AccountsPanel({ me, onUnauthorized }: Props) {
  const { message } = AntApp.useApp();
  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [resetFor, setResetFor] = useState<AdminAccount | null>(null);
  const [selfOpen, setSelfOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [addForm] = Form.useForm();
  const [resetForm] = Form.useForm();
  const [selfForm] = Form.useForm();
  const isAdmin = me.role === "admin";

  const fail = (e: unknown) => {
    if (e instanceof AdminApiError && e.status === 401) onUnauthorized();
    message.error(e instanceof Error ? e.message : String(e));
  };

  const load = async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      setAccounts((await adminApi.accounts()).accounts);
    } catch (e) {
      fail(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addAccount = async () => {
    try {
      const v = await addForm.validateFields();
      setBusy(true);
      await adminApi.createAccount(v.username, v.password, v.role);
      message.success(`已创建账号 ${v.username}`);
      setAddOpen(false);
      addForm.resetFields();
      await load();
    } catch (e) {
      if (e && typeof e === "object" && "errorFields" in e) return;
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async () => {
    if (!resetFor) return;
    try {
      const v = await resetForm.validateFields();
      setBusy(true);
      await adminApi.patchAccount(resetFor.username, { password: v.password });
      message.success(`已重置 ${resetFor.username} 的密码`);
      setResetFor(null);
      resetForm.resetFields();
    } catch (e) {
      if (e && typeof e === "object" && "errorFields" in e) return;
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const changeRole = async (username: string, role: AdminAccount["role"]) => {
    try {
      await adminApi.patchAccount(username, { role });
      message.success(`${username} 角色改为 ${role === "admin" ? "管理员" : "只读"}`);
      await load();
    } catch (e) {
      fail(e);
    }
  };

  const remove = async (username: string) => {
    try {
      await adminApi.deleteAccount(username);
      message.success(`已删除 ${username}`);
      await load();
    } catch (e) {
      fail(e);
    }
  };

  const changeSelf = async () => {
    try {
      const v = await selfForm.validateFields();
      setBusy(true);
      await adminApi.changeOwnPassword(v.old_password, v.new_password);
      message.success("密码已修改");
      setSelfOpen(false);
      selfForm.resetFields();
    } catch (e) {
      if (e && typeof e === "object" && "errorFields" in e) return;
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    { title: "用户名", dataIndex: "username", render: (v: string) => <strong>{v}{v === me.username ? "（我）" : ""}</strong> },
    {
      title: "角色",
      dataIndex: "role",
      render: (v: AdminAccount["role"], a: AdminAccount) =>
        isAdmin ? (
          <Select
            size="small"
            value={v}
            style={{ width: 110 }}
            onChange={(r) => void changeRole(a.username, r)}
            options={[
              { value: "admin", label: "管理员" },
              { value: "viewer", label: "只读" },
            ]}
          />
        ) : (
          <Tag color={v === "admin" ? "volcano" : "default"}>{v === "admin" ? "管理员" : "只读"}</Tag>
        ),
    },
    { title: "创建时间", dataIndex: "created_at" },
    { title: "最近登录", dataIndex: "last_login", render: (v: string | null) => v || "—" },
    {
      title: "操作",
      key: "op",
      render: (_: unknown, a: AdminAccount) =>
        isAdmin ? (
          <Space size={4}>
            <Button size="small" onClick={() => { setResetFor(a); resetForm.resetFields(); }}>
              重置密码
            </Button>
            <Popconfirm
              title={`删除账号 ${a.username}？`}
              disabled={a.username === me.username}
              onConfirm={() => void remove(a.username)}
            >
              <Button size="small" danger disabled={a.username === me.username}>
                删除
              </Button>
            </Popconfirm>
          </Space>
        ) : null,
    },
  ];

  return (
    <>
      <Space style={{ marginBottom: 12 }}>
        {isAdmin && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => { setAddOpen(true); addForm.resetFields(); }}>
            新建账号
          </Button>
        )}
        <Button onClick={() => { setSelfOpen(true); selfForm.resetFields(); }}>修改我的密码</Button>
        <span style={{ opacity: 0.65, fontSize: 13 }}>
          管理员可改上架/配置/账号；只读账号只能查看数据与状态
        </span>
      </Space>
      {isAdmin ? (
        <Table rowKey="username" size="small" loading={loading} columns={columns} dataSource={accounts} pagination={false} />
      ) : (
        <Tag>当前是只读账号，账号管理仅管理员可见</Tag>
      )}

      <Modal title="新建管理端账号" open={addOpen} onCancel={() => setAddOpen(false)} onOk={() => void addAccount()} confirmLoading={busy} okText="创建">
        <Form form={addForm} layout="vertical" initialValues={{ role: "viewer" }}>
          <Form.Item
            name="username"
            label="用户名"
            rules={[
              { required: true, message: "请输入用户名" },
              { pattern: /^[a-z0-9][a-z0-9_-]{2,31}$/, message: "3-32 位小写字母/数字/-/_，字母或数字开头" },
            ]}
          >
            <Input autoComplete="off" />
          </Form.Item>
          <Form.Item name="password" label="密码" rules={[{ required: true, min: 8, max: 128, message: "8-128 位" }]}>
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Form.Item name="role" label="角色">
            <Select
              options={[
                { value: "viewer", label: "只读（可查看游戏、配置、状态）" },
                { value: "admin", label: "管理员（可修改全部内容与账号）" },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal title={`重置密码：${resetFor?.username ?? ""}`} open={Boolean(resetFor)} onCancel={() => setResetFor(null)} onOk={() => void resetPassword()} confirmLoading={busy} okText="重置">
        <Form form={resetForm} layout="vertical">
          <Form.Item name="password" label="新密码" rules={[{ required: true, min: 8, max: 128, message: "8-128 位" }]}>
            <Input.Password autoComplete="new-password" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal title="修改我的密码" open={selfOpen} onCancel={() => setSelfOpen(false)} onOk={() => void changeSelf()} confirmLoading={busy} okText="保存">
        <Form form={selfForm} layout="vertical">
          <Form.Item name="old_password" label="原密码" rules={[{ required: true, message: "请输入原密码" }]}>
            <Input.Password autoComplete="current-password" />
          </Form.Item>
          <Form.Item name="new_password" label="新密码" rules={[{ required: true, min: 8, max: 128, message: "8-128 位" }]}>
            <Input.Password autoComplete="new-password" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
