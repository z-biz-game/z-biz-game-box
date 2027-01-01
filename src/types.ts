export type Platform = "desktop" | "mobile";

export interface StorefrontTheme {
  paper: string;
  paper2: string;
  ink: string;
  inkSoft: string;
  rule: string;
  accent: string;
}

export interface StorefrontConfig {
  site_title: string;
  site_kicker: string;
  site_en: string;
  banner: string;
  theme: StorefrontTheme;
}

export interface GameEntry {
  id: string;
  display_name: string;
  group: string;
  group_label: string;
  platform: Platform;
  summary: string;
  pages_url: string;
  icon_url: string;
  size_kb: number;
  head: string;
  git_ref: string;
  bundle_id?: string;
  featured?: boolean;
}

export interface AdminGame extends GameEntry {
  published: boolean;
  order: number;
}

export interface CatalogGroup {
  code: string;
  label: string;
  count: number;
}

export interface Catalog {
  generated_at: string;
  source: string;
  org: string;
  counts: { total: number; desktop: number; mobile: number };
  groups: CatalogGroup[];
  games: GameEntry[];
}

export interface InstallRecord {
  repo: string;
  git_ref: string;
  head: string;
  installed_at: string;
  bytes: number;
  files: number;
}

export type Phase = "下载中" | "解包中" | "组装站点" | "完成";

export interface InstallProgress {
  repo: string;
  phase: Phase;
  pct: number;
}
