import 'package:material_ui/material_ui.dart';

import '../models/storefront.dart';
import '../services/box_api.dart';
import '../services/links.dart';
import '../theme/box_theme.dart';

/// 设置：服务器地址、测试连接、刷新、管理端入口、清除缓存、版本。
class SettingsTab extends StatefulWidget {
  final Storefront? storefront;
  final String baseUrl;
  final bool offline;
  final BoxApi api;
  final Future<void> Function(String baseUrl) onSaveBaseUrl;
  final Future<void> Function() onRefresh;
  final Future<void> Function() onClearCache;

  const SettingsTab({
    super.key,
    required this.storefront,
    required this.baseUrl,
    required this.offline,
    required this.api,
    required this.onSaveBaseUrl,
    required this.onRefresh,
    required this.onClearCache,
  });

  @override
  State<SettingsTab> createState() => _SettingsTabState();
}

class _SettingsTabState extends State<SettingsTab> {
  late final TextEditingController _ctrl;
  bool _testing = false;
  bool _saving = false;
  String? _testResult;
  bool _testOk = false;

  @override
  void initState() {
    super.initState();
    _ctrl = TextEditingController(text: widget.baseUrl);
  }

  @override
  void didUpdateWidget(covariant SettingsTab oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.baseUrl != widget.baseUrl && !_ctrl.selection.isValid) {
      _ctrl.text = widget.baseUrl;
    }
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  Future<void> _test() async {
    final url = normalizeBaseUrl(_ctrl.text);
    setState(() {
      _testing = true;
      _testResult = null;
    });
    try {
      await widget.api.health(url);
      final sf = await widget.api.fetchStorefront(url);
      if (!mounted) return;
      setState(() {
        _testOk = true;
        _testResult = "连接成功：共 ${sf.catalog.games.length} 款游戏 · 站名「${sf.config.siteTitle}」";
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _testOk = false;
        _testResult = e.toString();
      });
    } finally {
      if (mounted) setState(() => _testing = false);
    }
  }

  Future<void> _save() async {
    final url = normalizeBaseUrl(_ctrl.text);
    _ctrl.text = url;
    setState(() => _saving = true);
    try {
      await widget.onSaveBaseUrl(url);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text("已保存服务器地址并刷新：$url")),
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _openAdmin() async {
    final url = "${normalizeBaseUrl(widget.baseUrl)}/admin";
    final err = await openExternal(url);
    if (err != null && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(err)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final sf = widget.storefront;
    final colors = BoxColors.fromTheme(
      (sf?.config ?? const StorefrontConfig()).theme,
    );
    return ListView(
      padding: const EdgeInsets.fromLTRB(14, 8, 14, 32),
      children: [
        Text("盒子服务", style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
        const SizedBox(height: 8),
        TextField(
          controller: _ctrl,
          keyboardType: TextInputType.url,
          autocorrect: false,
          decoration: const InputDecoration(
            labelText: "服务器地址",
            hintText: "https://box.zopc.top 或 http://192.168.31.136:30980",
            isDense: true,
          ),
        ),
        const SizedBox(height: 8),
        Row(
          children: [
            OutlinedButton(
              onPressed: _testing ? null : _test,
              child: Text(_testing ? "测试中…" : "测试连接"),
            ),
            const SizedBox(width: 8),
            FilledButton(
              onPressed: _saving ? null : _save,
              child: Text(_saving ? "保存中…" : "保存并刷新"),
            ),
            const Spacer(),
            IconButton(
              tooltip: "立即刷新门面",
              onPressed: () => widget.onRefresh(),
              icon: const Icon(Icons.refresh),
            ),
          ],
        ),
        if (_testResult != null) ...[
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: (_testOk ? Colors.green : Colors.red).withValues(alpha: 0.08),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Text(
              _testResult!,
              style: TextStyle(color: _testOk ? Colors.green.shade800 : Colors.red.shade800),
            ),
          ),
        ],
        const SizedBox(height: 16),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text("当前连接", style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
                const SizedBox(height: 8),
                _kv(theme, "服务器", widget.baseUrl),
                _kv(theme, "状态", widget.offline ? "离线缓存（拉取失败，展示上次数据）" : "在线 · 实时门面"),
                if (sf != null) ...[
                  _kv(theme, "目录", "共 ${sf.catalog.games.length} 款 · 网页 ${sf.catalog.desktopCount} · 手机 ${sf.catalog.mobileCount}"),
                  _kv(theme, "站点", "${sf.config.siteTitle} · ${sf.config.siteEn}"),
                  if (sf.updatedAt.isNotEmpty) _kv(theme, "门面更新", sf.updatedAt),
                ],
                const SizedBox(height: 8),
                Row(
                  children: [
                    Container(
                      width: 16,
                      height: 16,
                      decoration: BoxDecoration(
                        color: colors.accent,
                        borderRadius: BorderRadius.circular(4),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text("主题强调色 ${colors.accent.toARGB32().toRadixString(16).toUpperCase()}",
                        style: theme.textTheme.bodySmall),
                  ],
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        ListTile(
          contentPadding: EdgeInsets.zero,
          leading: const Icon(Icons.admin_panel_settings_outlined),
          title: const Text("打开管理端（浏览器）"),
          subtitle: const Text("游戏上架 / 排序 / 站点配置 / 账号管理在网页端进行"),
          trailing: const Icon(Icons.open_in_new, size: 16),
          onTap: _openAdmin,
        ),
        const Divider(),
        ListTile(
          contentPadding: EdgeInsets.zero,
          leading: const Icon(Icons.delete_outline),
          title: const Text("清除离线目录缓存"),
          subtitle: const Text("下次启动必须连上服务才能显示目录"),
          onTap: () async {
            await widget.onClearCache();
            if (context.mounted) {
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(content: Text("已清除离线缓存")),
              );
            }
          },
        ),
        const Divider(),
        ListTile(
          contentPadding: EdgeInsets.zero,
          leading: const Icon(Icons.info_outline),
          title: const Text("关于"),
          subtitle: const Text("游戏盒子移动端 0.1.0 · Flutter（Android / iOS）"),
        ),
      ],
    );
  }

  Widget _kv(ThemeData theme, String k, String v) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 76,
            child: Text(k, style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
          ),
          Expanded(child: Text(v, style: theme.textTheme.bodySmall)),
        ],
      ),
    );
  }
}
