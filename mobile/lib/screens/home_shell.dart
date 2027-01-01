import 'package:material_ui/material_ui.dart';

import '../models/storefront.dart';
import '../services/box_api.dart';
import 'all_tab.dart';
import 'front_tab.dart';
import 'mobile_tab.dart';
import 'settings_tab.dart';

/// 四 Tab 外壳：头版 / 全部 / 手机端 / 设置。
class HomeShell extends StatefulWidget {
  final Storefront? storefront;
  final StorefrontConfig config;
  final String baseUrl;
  final bool offline;
  final bool loading;
  final String? error;
  final BoxApi api;
  final Future<void> Function() onRefresh;
  final Future<void> Function(String baseUrl) onSaveBaseUrl;
  final Future<void> Function() onClearCache;

  const HomeShell({
    super.key,
    required this.storefront,
    required this.config,
    required this.baseUrl,
    required this.offline,
    required this.loading,
    required this.error,
    required this.api,
    required this.onRefresh,
    required this.onSaveBaseUrl,
    required this.onClearCache,
  });

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _tab = 0;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cfg = widget.config;
    final sf = widget.storefront;

    final tabs = [
      FrontTab(storefront: sf, baseUrl: widget.baseUrl, onRefresh: widget.onRefresh),
      AllTab(storefront: sf, baseUrl: widget.baseUrl, onRefresh: widget.onRefresh),
      MobileTab(storefront: sf, baseUrl: widget.baseUrl, onRefresh: widget.onRefresh),
      SettingsTab(
        storefront: sf,
        baseUrl: widget.baseUrl,
        offline: widget.offline,
        api: widget.api,
        onSaveBaseUrl: widget.onSaveBaseUrl,
        onRefresh: widget.onRefresh,
        onClearCache: widget.onClearCache,
      ),
    ];

    Widget body;
    if (sf == null && widget.loading) {
      body = const Center(child: CircularProgressIndicator());
    } else if (sf == null && widget.error != null && _tab != 3) {
      body = Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.cloud_off, size: 44, color: theme.colorScheme.primary),
              const SizedBox(height: 12),
              Text(widget.error!, textAlign: TextAlign.center),
              const SizedBox(height: 6),
              Text(widget.baseUrl, style: theme.textTheme.bodySmall),
              const SizedBox(height: 16),
              FilledButton(onPressed: widget.onRefresh, child: const Text("重试")),
              const SizedBox(height: 8),
              TextButton(
                onPressed: () => setState(() => _tab = 3),
                child: const Text("修改服务器地址"),
              ),
            ],
          ),
        ),
      );
    } else {
      body = IndexedStack(index: _tab, children: tabs);
    }

    return Scaffold(
      appBar: AppBar(
        toolbarHeight: 68,
        titleSpacing: 14,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              cfg.siteKicker,
              style: theme.textTheme.labelSmall?.copyWith(
                letterSpacing: 1.6,
                color: theme.colorScheme.onSurfaceVariant,
              ),
              overflow: TextOverflow.ellipsis,
            ),
            const SizedBox(height: 2),
            Row(
              crossAxisAlignment: CrossAxisAlignment.baseline,
              textBaseline: TextBaseline.alphabetic,
              children: [
                Text(
                  cfg.siteTitle,
                  style: theme.textTheme.headlineSmall?.copyWith(
                    fontWeight: FontWeight.w800,
                    letterSpacing: 2,
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  cfg.siteEn,
                  style: theme.textTheme.labelSmall?.copyWith(
                    color: theme.colorScheme.primary,
                    letterSpacing: 2.4,
                  ),
                ),
              ],
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: "刷新",
            onPressed: widget.loading ? null : () => widget.onRefresh(),
            icon: widget.loading
                ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                : const Icon(Icons.refresh),
          ),
        ],
      ),
      body: Column(
        children: [
          if (widget.offline)
            Container(
              width: double.infinity,
              color: theme.colorScheme.primary.withValues(alpha: 0.1),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 5),
              child: Text(
                "离线缓存：连不上服务器，当前显示上次同步的目录",
                style: theme.textTheme.labelSmall?.copyWith(color: theme.colorScheme.primary),
              ),
            ),
          Expanded(child: body),
        ],
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        onDestinationSelected: (i) => setState(() => _tab = i),
        destinations: [
          NavigationDestination(
            icon: const Icon(Icons.newspaper_outlined),
            selectedIcon: const Icon(Icons.newspaper),
            label: "头版",
          ),
          NavigationDestination(
            icon: const Icon(Icons.grid_view_outlined),
            selectedIcon: const Icon(Icons.grid_view),
            label: "全部",
          ),
          NavigationDestination(
            icon: const Icon(Icons.phone_iphone_outlined),
            selectedIcon: const Icon(Icons.phone_iphone),
            label: "手机端",
          ),
          NavigationDestination(
            icon: const Icon(Icons.settings_outlined),
            selectedIcon: const Icon(Icons.settings),
            label: "设置",
          ),
        ],
      ),
    );
  }
}
