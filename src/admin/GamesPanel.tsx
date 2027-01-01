import { useEffect, useMemo, useState } from "react";
import { App as AntApp, Button, Form, Input, Modal, Select, Space, Switch, Table, Tag } from "antd";
import { EditOutlined, StarFilled, StarOutlined } from "@ant-design/icons";

import { adminApi, AdminApiError } from "../adminApi";
import type { AdminGame } from "../types";

interface Props {
  onUnauthorized: () => void;
  readOnly: boolean;
}

export function GamesPanel({ onUnauthorized, readOnly }: Props) {
  const { message } = AntApp.useApp();
  const [games, setGames] = useState<AdminGame[]>([]);
  const [groups, setGroups] = useState<{ code: string; label: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string>("");
  const [q, setQ] = useState("");
  const [platform, setPlatform] = useState<"all" | "desktop" | "mobile">("all");
  const [onlyOff, setOnlyOff] = useState(false);
  const [editing, setEditing] = useState<AdminGame | null>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const handleErr = (e: unknown) => {
    if (e instanceof AdminApiError && (e.status === 401 || e.status === 403)) {
      if (e.status === 401) onUnauthorized();
    }
    message.error(e instanceof Error ? e.message : String(e));
  };

  const load = async () => {
    setLoading(true);
    try {
      const data = await adminApi.games();
      setGames(data.games);
      setGroups(data.groups);
    } catch (e) {
      handleErr(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const kw = q.trim().toLowerCase();
    return games.filter((g) => {
      if (platform !== "all" && g.platform !== platform) return false;
      if (onlyOff && g.published) return false;
      if (!kw) return true;
      return (
        g.id.toLowerCase().includes(kw) ||
        g.display_name.toLowerCase().includes(kw) ||
        g.summary.toLowerCase().includes(kw)
      );
    });
  }, [games, q, platform, onlyOff]);

  const patchLocal = (id: string, patch: Partial<AdminGame>) => {
    setGames((prev) => prev.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  };

  const togglePublished = async (g: AdminGame, checked: boolean) => {
    if (readOnly) return;
    patchLocal(g.id, { published: checked });
    try {
      await adminApi.updateGame(g.id, { published: checked });
      message.success(`${g.display_name} 已${checked ? "上架" : "下架"}`);
    } catch (e) {
      patchLocal(g.id, { published: !checked });
      handleErr(e);
    }
  };

  const setFeatured = async (g: AdminGame) => {
    if (readOnly) return;
    const next = !g.featured;
    try {
      await adminApi.updateGame(g.id, { featured: next });
      const data = await adminApi.games();
      setGames(data.games);
      message.success(next ? `头条已设为「${g.display_name}」` : "已取消头条");
    } catch (e) {
      handleErr(e);
    }
  };

  const move = async (g: AdminGame, dir: -1 | 1) => {
    if (readOnly) return;
    const idx = games.findIndex((x) => x.id === g.id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= games.length) return;
    const next = games.slice();
    [next[idx], next[target]] = [next[target], next[idx]];
    setGames(next);
    setBusy(g.id);
    try {
      const data = await adminApi.reorder(next.map((x) => x.id));
      setGames(data.games);
    } catch (e) {
      handleErr(e);
      void load();
    } finally {
      setBusy("");
    }
  };

  const openEdit = (g: AdminGame) => {
    setEditing(g);
    form.setFieldsValue({
      display_name: g.display_name,
      summary: g.summary,
      group: g.group,
      published: g.published,
      featured: Boolean(g.featured),
    });
  };

  const saveEdit = async () => {
    if (!editing) return;
    try {
      const values = await form.validateFields();
      setSaving(true);
      await adminApi.updateGame(editing.id, values);
      message.success("已保存");
      setEditing(null);
      await load();
    } catch (e) {
      if (e && typeof e === "object" && "errorFields" in e) return;
      handleErr(e);
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      title: "顺序",
      key: "order",
      width: 86,
      render: (_: unknown, g: AdminGame, i: number) => (
        <Space size={2}>
          <Button size="small" disabled={readOnly || i === 0 || busy === g.id} onClick={() => move(g, -1)}>
            ↑
          </Button>
          <Button size="small" disabled={readOnly || i === games.length - 1 || busy === g.id} onClick={() => move(g, 1)}>
            ↓
          </Button>
        </Space>
      ),
    },
    {
      title: "游戏",
      key: "name",
      render: (_: unknown, g: AdminGame) => (
        <div>
          <div style={{ fontWeight: 600 }}>
            {g.display_name}
            {g.featured && <Tag color="volcano" style={{ marginLeft: 8 }}>头条</Tag>}
          </div>
          <div style={{ fontSize: 12, opacity: 0.65, fontFamily: "ui-monospace, Menlo, monospace" }}>{g.id}</div>
        </div>
      ),
    },
    {
      title: "平台",
      dataIndex: "platform",
      width: 90,
      render: (v: string) => <Tag color={v === "desktop" ? "blue" : "green"}>{v === "desktop" ? "网页" : "手机"}</Tag>,
    },
    {
      title: "分组",
      dataIndex: "group",
      width: 200,
      render: (v: string, g: AdminGame) => `${v} · ${g.group_label}`,
    },
    {
      title: "摘要",
      dataIndex: "summary",
      ellipsis: true,
    },
    {
      title: "上架",
      key: "published",
      width: 80,
      render: (_: unknown, g: AdminGame) => (
        <Switch size="small" checked={g.published} disabled={readOnly} onChange={(v) => togglePublished(g, v)} />
      ),
    },
    {
      title: "头条",
      key: "featured",
      width: 70,
      render: (_: unknown, g: AdminGame) => (
        <Button
          size="small"
          type="text"
          disabled={readOnly || g.platform !== "desktop"}
          onClick={() => setFeatured(g)}
          icon={g.featured ? <StarFilled style={{ color: "#d4380d" }} /> : <StarOutlined />}
          title={g.featured ? "取消头条" : "设为头条"}
        />
      ),
    },
    {
      title: "操作",
      key: "edit",
      width: 80,
      render: (_: unknown, g: AdminGame) => (
        <Button size="small" icon={<EditOutlined />} disabled={readOnly} onClick={() => openEdit(g)}>
          编辑
        </Button>
      ),
    },
  ];

  return (
    <>
      <Space wrap style={{ marginBottom: 12 }}>
        <Input.Search
          placeholder="搜名称 / 仓库 / 摘要"
          allowClear
          style={{ width: 240 }}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <Select
          value={platform}
          style={{ width: 120 }}
          onChange={(v) => setPlatform(v)}
          options={[
            { value: "all", label: "全部平台" },
            { value: "desktop", label: "网页（桌面可玩）" },
            { value: "mobile", label: "手机端" },
          ]}
        />
        <Space>
          <Switch size="small" checked={onlyOff} onChange={setOnlyOff} />
          <span>只看已下架</span>
        </Space>
        <Button onClick={() => void load()} loading={loading}>
          刷新
        </Button>
        <span style={{ opacity: 0.65, fontSize: 13 }}>
          共 {games.length} 款 · 已上架 {games.filter((g) => g.published).length} 款
        </span>
      </Space>
      <Table
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={filtered}
        pagination={{ pageSize: 20, showSizeChanger: true, showTotal: (t) => `共 ${t} 款` }}
        scroll={{ x: 1080 }}
      />
      <Modal
        title={editing ? `编辑：${editing.id}` : "编辑"}
        open={Boolean(editing)}
        onCancel={() => setEditing(null)}
        onOk={saveEdit}
        confirmLoading={saving}
        okText="保存"
        width={620}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="display_name" label="展示名" rules={[{ required: true, message: "展示名不能为空" }]}>
            <Input maxLength={80} showCount />
          </Form.Item>
          <Form.Item name="summary" label="简介" rules={[{ required: true, message: "简介不能为空" }]}>
            <Input.TextArea rows={4} maxLength={1200} showCount />
          </Form.Item>
          <Form.Item name="group" label="分组">
            <Select options={groups.map((g) => ({ value: g.code, label: `${g.code} · ${g.label}` }))} />
          </Form.Item>
          <Space size={24}>
            <Form.Item name="published" label="上架" valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item name="featured" label="头条" valuePropName="checked">
              <Switch disabled={editing?.platform !== "desktop"} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>
    </>
  );
}
