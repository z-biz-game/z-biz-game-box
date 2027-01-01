import { useEffect, useState } from "react";
import { App as AntApp, Button, ColorPicker, Form, Input, Space } from "antd";

import { adminApi, AdminApiError } from "../adminApi";
import { DEFAULT_STOREFRONT_CONFIG, mergeConfig } from "../storefront";
import type { StorefrontConfig } from "../types";

interface Props {
  onUnauthorized: () => void;
  readOnly: boolean;
}

const THEME_FIELDS: { key: keyof StorefrontConfig["theme"]; label: string }[] = [
  { key: "paper", label: "纸面底色（paper）" },
  { key: "paper2", label: "次级底色（paper-2）" },
  { key: "ink", label: "正文墨色（ink）" },
  { key: "inkSoft", label: "次要文字（ink-soft）" },
  { key: "rule", label: "分隔线（rule）" },
  { key: "accent", label: "强调色（accent）" },
];

export function ConfigPanel({ onUnauthorized, readOnly }: Props) {
  const { message } = AntApp.useApp();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fill = (cfg: StorefrontConfig) => {
    form.setFieldsValue({
      ...cfg,
      theme: { ...cfg.theme },
    });
  };

  const load = async () => {
    setLoading(true);
    try {
      const data = await adminApi.getConfig();
      fill(mergeConfig(data.config));
    } catch (e) {
      if (e instanceof AdminApiError && e.status === 401) onUnauthorized();
      message.error(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async () => {
    if (readOnly) return;
    try {
      const values = await form.validateFields();
      setSaving(true);
      const payload: Partial<StorefrontConfig> = {
        site_title: values.site_title,
        site_kicker: values.site_kicker,
        site_en: values.site_en,
        banner: values.banner,
        theme: values.theme,
      };
      const data = await adminApi.putConfig(payload);
      fill(mergeConfig(data.config));
      message.success("站点配置已保存，用户端刷新即生效");
    } catch (e) {
      if (e && typeof e === "object" && "errorFields" in e) return;
      if (e instanceof AdminApiError && e.status === 401) onUnauthorized();
      message.error(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const resetDefaults = () => {
    fill(DEFAULT_STOREFRONT_CONFIG);
    message.info("已填回默认值，点「保存配置」生效");
  };

  return (
    <div style={{ maxWidth: 720 }}>
      <Form form={form} layout="vertical" disabled={readOnly || loading}>
        <Form.Item name="site_title" label="站名（报头大标题）" rules={[{ required: true, max: 40 }]}>
          <Input maxLength={40} showCount />
        </Form.Item>
        <Form.Item name="site_kicker" label="眉题（报头小字）" rules={[{ max: 80 }]}>
          <Input maxLength={80} showCount />
        </Form.Item>
        <Form.Item name="site_en" label="英文副题" rules={[{ max: 40 }]}>
          <Input maxLength={40} showCount />
        </Form.Item>
        <Form.Item name="banner" label="顶部横幅文案" rules={[{ max: 200 }]}>
          <Input.TextArea rows={2} maxLength={200} showCount />
        </Form.Item>
        <div style={{ fontWeight: 600, margin: "8px 0 12px" }}>主题色</div>
        <Space wrap size={[24, 12]}>
          {THEME_FIELDS.map((f) => (
            <Form.Item
              key={f.key}
              name={["theme", f.key]}
              label={f.label}
              rules={[{ pattern: /^#[0-9a-fA-F]{6}$/, message: "须为 #rrggbb" }]}
              getValueFromEvent={(color: { toHexString?: () => string } | string) =>
                typeof color === "string" ? color : (color?.toHexString?.() ?? "")
              }
              style={{ marginBottom: 8 }}
            >
              <ColorPicker showText />
            </Form.Item>
          ))}
        </Space>
        <div style={{ marginTop: 8 }}>
          <Space>
            <Button type="primary" onClick={() => void save()} loading={saving} disabled={readOnly}>
              保存配置
            </Button>
            <Button onClick={resetDefaults} disabled={readOnly}>
              填回默认值
            </Button>
            <Button href="/" target="_blank">
              打开用户端预览
            </Button>
          </Space>
        </div>
      </Form>
    </div>
  );
}
