import { useEffect, useState } from "react";
import { App as AntApp, Alert, Button, Descriptions, Space, Table, Tag } from "antd";

import { adminApi, AdminApiError, type AdminStatus } from "../adminApi";

interface Props {
  onUnauthorized: () => void;
}

function fmtUptime(sec: number): string {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (d > 0) return `${d} 天 ${h} 小时`;
  if (h > 0) return `${h} 小时 ${m} 分`;
  return `${m} 分 ${sec % 60} 秒`;
}

export function StatusPanel({ onUnauthorized }: Props) {
  const { message } = AntApp.useApp();
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      setStatus(await adminApi.status());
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

  if (!status) {
    return <Table loading={loading} dataSource={[]} columns={[]} pagination={false} />;
  }

  const b = status.build;
  const ready = status.sites.ready;
  const total = status.sites.desktop_total;

  return (
    <>
      <Space style={{ marginBottom: 12 }}>
        <Button onClick={() => void load()} loading={loading}>
          重新检查
        </Button>
        <span style={{ opacity: 0.65, fontSize: 13 }}>
          重新部署请在开发机执行 <code>npm run deploy:zifang002</code>（本服务只读展示状态）
        </span>
      </Space>
      <Descriptions bordered size="small" column={2} style={{ marginBottom: 16 }}>
        <Descriptions.Item label="盒子版本">{b.version ?? "未知"}</Descriptions.Item>
        <Descriptions.Item label="构建 commit">{b.commit ?? "未知"}</Descriptions.Item>
        <Descriptions.Item label="构建时间">{b.built_at ?? "未知"}</Descriptions.Item>
        <Descriptions.Item label="部署时间（www/index.html）">{status.deployed_at || "未知"}</Descriptions.Item>
        <Descriptions.Item label="目录生成时间">{status.state_updated_at || "-"}</Descriptions.Item>
        <Descriptions.Item label="目录条数">
          共 {status.counts.total} 款 · 已上架 {status.counts.published} 款（网页 {status.counts.desktop} · 手机 {status.counts.mobile}）
        </Descriptions.Item>
        <Descriptions.Item label="游戏站点就绪" span={2}>
          {ready === total ? (
            <Tag color="green">全部就绪 {ready}/{total}</Tag>
          ) : (
            <Tag color="orange">
              就绪 {ready}/{total}，缺 {total - ready} 个站点
            </Tag>
          )}
        </Descriptions.Item>
        <Descriptions.Item label="后端主机">{status.server.hostname}</Descriptions.Item>
        <Descriptions.Item label="运行时长">{fmtUptime(status.server.uptime_sec)}</Descriptions.Item>
        <Descriptions.Item label="Python">{status.server.python}</Descriptions.Item>
        <Descriptions.Item label="静态目录">{status.server.www_dir}</Descriptions.Item>
        <Descriptions.Item label="状态文件" span={2}>
          {status.server.state_path}
        </Descriptions.Item>
      </Descriptions>
      {status.sites.missing.length > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message={`以下 ${status.sites.missing.length} 款网页游戏在本机缺站点产物（/games/<id>/index.html）：`}
          description={status.sites.missing.join("、")}
        />
      )}
    </>
  );
}
