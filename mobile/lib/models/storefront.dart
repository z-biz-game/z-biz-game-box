// 用户端门面数据模型：对应 GET /api/storefront 的返回。
// 全部字段做了缺失兜底 —— 管理端/静态目录字段增减时 App 不至于白屏。

String _str(dynamic v, [String fallback = ""]) => v is String ? v : fallback;

bool _bool(dynamic v, [bool fallback = false]) => v is bool ? v : fallback;

double _num(dynamic v, [double fallback = 0]) =>
    v is num ? v.toDouble() : (v is String ? double.tryParse(v) ?? fallback : fallback);

class StorefrontTheme {
  final String paper;
  final String paper2;
  final String ink;
  final String inkSoft;
  final String rule;
  final String accent;

  const StorefrontTheme({
    this.paper = "#f4efe3",
    this.paper2 = "#ebe4d4",
    this.ink = "#16130f",
    this.inkSoft = "#4a443a",
    this.rule = "#2a251d",
    this.accent = "#8c2f2f",
  });

  factory StorefrontTheme.fromJson(dynamic raw) {
    if (raw is! Map) return const StorefrontTheme();
    const d = StorefrontTheme();
    return StorefrontTheme(
      paper: _str(raw['paper'], d.paper),
      paper2: _str(raw['paper2'], d.paper2),
      ink: _str(raw['ink'], d.ink),
      inkSoft: _str(raw['inkSoft'], d.inkSoft),
      rule: _str(raw['rule'], d.rule),
      accent: _str(raw['accent'], d.accent),
    );
  }
}

class StorefrontConfig {
  final String siteTitle;
  final String siteKicker;
  final String siteEn;
  final String banner;
  final StorefrontTheme theme;

  const StorefrontConfig({
    this.siteTitle = "游戏盒子",
    this.siteKicker = "z-biz-game · 桌面游戏库",
    this.siteEn = "GAME BOX",
    this.banner = "网页形态：点「开始游戏」直接在浏览器里玩；手机上可用浏览器菜单「添加到主屏幕」当应用用。",
    this.theme = const StorefrontTheme(),
  });

  factory StorefrontConfig.fromJson(dynamic raw) {
    if (raw is! Map) return const StorefrontConfig();
    const d = StorefrontConfig();
    return StorefrontConfig(
      siteTitle: _str(raw['site_title'], d.siteTitle),
      siteKicker: _str(raw['site_kicker'], d.siteKicker),
      siteEn: _str(raw['site_en'], d.siteEn),
      banner: _str(raw['banner'], d.banner),
      theme: StorefrontTheme.fromJson(raw['theme']),
    );
  }
}

class GameEntry {
  final String id;
  final String displayName;
  final String group;
  final String groupLabel;
  final String platform;
  final String summary;
  final String pagesUrl;
  final String iconUrl;
  final double sizeKb;
  final String head;
  final String gitRef;
  final bool featured;
  final bool published;
  final double order;

  const GameEntry({
    required this.id,
    required this.displayName,
    required this.group,
    required this.groupLabel,
    required this.platform,
    required this.summary,
    required this.pagesUrl,
    required this.iconUrl,
    required this.sizeKb,
    required this.head,
    required this.gitRef,
    required this.featured,
    required this.published,
    required this.order,
  });

  bool get isDesktop => platform == "desktop";

  factory GameEntry.fromJson(dynamic raw) {
    final m = raw is Map ? raw : const {};
    final id = _str(m['id']);
    return GameEntry(
      id: id,
      displayName: _str(m['display_name'], id),
      group: _str(m['group']),
      groupLabel: _str(m['group_label']),
      platform: _str(m['platform'], 'desktop'),
      summary: _str(m['summary']),
      pagesUrl: _str(m['pages_url']),
      iconUrl: _str(m['icon_url']),
      sizeKb: _num(m['size_kb']),
      head: _str(m['head']),
      gitRef: _str(m['git_ref'], 'main'),
      featured: _bool(m['featured']),
      published: _bool(m['published'], true),
      order: _num(m['order']),
    );
  }
}

class CatalogGroup {
  final String code;
  final String label;
  final int count;

  const CatalogGroup({required this.code, required this.label, required this.count});

  factory CatalogGroup.fromJson(dynamic raw) {
    final m = raw is Map ? raw : const {};
    return CatalogGroup(
      code: _str(m['code']),
      label: _str(m['label']),
      count: _num(m['count']).toInt(),
    );
  }
}

class Catalog {
  final String generatedAt;
  final int totalCount;
  final int desktopCount;
  final int mobileCount;
  final List<CatalogGroup> groups;
  final List<GameEntry> games;

  const Catalog({
    required this.generatedAt,
    required this.totalCount,
    required this.desktopCount,
    required this.mobileCount,
    required this.groups,
    required this.games,
  });

  factory Catalog.fromJson(dynamic raw) {
    final m = raw is Map ? raw : const {};
    final counts = m['counts'] is Map ? m['counts'] as Map : const {};
    final gamesRaw = m['games'] is List ? m['games'] as List : const [];
    final games = gamesRaw.map(GameEntry.fromJson).where((g) => g.id.isNotEmpty).toList();
    final groupsRaw = m['groups'] is List ? m['groups'] as List : const [];
    return Catalog(
      generatedAt: _str(m['generated_at']),
      totalCount: _num(counts['total']).toInt(),
      desktopCount: _num(counts['desktop']).toInt(),
      mobileCount: _num(counts['mobile']).toInt(),
      groups: groupsRaw.map(CatalogGroup.fromJson).where((g) => g.code.isNotEmpty).toList(),
      games: games,
    );
  }
}

class Storefront {
  final StorefrontConfig config;
  final Catalog catalog;
  final String updatedAt;

  const Storefront({required this.config, required this.catalog, this.updatedAt = ""});

  List<GameEntry> get desktopGames =>
      catalog.games.where((g) => g.isDesktop).toList(growable: false);

  List<GameEntry> get mobileGames =>
      catalog.games.where((g) => !g.isDesktop).toList(growable: false);

  /// 头版头条：优先取标记为 featured 的桌面游戏，否则取第一款桌面游戏。
  GameEntry? get featuredGame {
    final desktop = desktopGames;
    for (final g in desktop) {
      if (g.featured) return g;
    }
    return desktop.isEmpty ? null : desktop.first;
  }

  factory Storefront.fromJson(dynamic raw) {
    if (raw is! Map) {
      throw const FormatException("门面响应不是 JSON 对象");
    }
    final cat = raw['catalog'];
    if (cat is! Map || cat['games'] is! List) {
      throw const FormatException("门面响应缺 catalog.games");
    }
    return Storefront(
      config: StorefrontConfig.fromJson(raw['config']),
      catalog: Catalog.fromJson(cat),
      updatedAt: _str(raw['updated_at']),
    );
  }
}
