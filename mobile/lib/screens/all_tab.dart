import 'package:material_ui/material_ui.dart';

import '../models/storefront.dart';
import '../widgets/game_card.dart';
import 'player_screen.dart';

/// 全部游戏：搜索 + 分组/平台筛选。
class AllTab extends StatefulWidget {
  final Storefront? storefront;
  final String baseUrl;
  final Future<void> Function() onRefresh;

  const AllTab({
    super.key,
    required this.storefront,
    required this.baseUrl,
    required this.onRefresh,
  });

  @override
  State<AllTab> createState() => _AllTabState();
}

class _AllTabState extends State<AllTab> {
  final _searchCtrl = TextEditingController();
  String _query = "";
  String _group = "";
  String _platform = "all";

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  void _play(GameEntry game) {
    Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => PlayerScreen(game: game, baseUrl: widget.baseUrl)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final sf = widget.storefront;
    final theme = Theme.of(context);
    if (sf == null) {
      return const Center(child: Text("还没有可显示的目录"));
    }
    final kw = _query.trim().toLowerCase();
    final games = sf.catalog.games.where((g) {
      if (_platform == "desktop" && !g.isDesktop) return false;
      if (_platform == "mobile" && g.isDesktop) return false;
      if (_group.isNotEmpty && g.group != _group) return false;
      if (kw.isEmpty) return true;
      return g.id.toLowerCase().contains(kw) ||
          g.displayName.toLowerCase().contains(kw) ||
          g.summary.toLowerCase().contains(kw);
    }).toList(growable: false);

    final groups = <String, String>{
      for (final g in sf.catalog.groups) g.code: g.label,
    };

    return RefreshIndicator(
      onRefresh: widget.onRefresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(14, 4, 14, 32),
        children: [
          TextField(
            controller: _searchCtrl,
            onChanged: (v) => setState(() => _query = v),
            textInputAction: TextInputAction.search,
            decoration: InputDecoration(
              prefixIcon: const Icon(Icons.search, size: 20),
              hintText: "搜名称 / 仓库 / 摘要",
              isDense: true,
              suffixIcon: _query.isEmpty
                  ? null
                  : IconButton(
                      icon: const Icon(Icons.clear, size: 18),
                      onPressed: () {
                        _searchCtrl.clear();
                        setState(() => _query = "");
                      },
                    ),
            ),
          ),
          const SizedBox(height: 8),
          SizedBox(
            height: 34,
            child: ListView(
              scrollDirection: Axis.horizontal,
              children: [
                for (final opt in const [
                  ("all", "全部平台"),
                  ("desktop", "网页"),
                  ("mobile", "手机端"),
                ])
                  Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: ChoiceChip(
                      label: Text(opt.$2),
                      selected: _platform == opt.$1,
                      onSelected: (_) => setState(() => _platform = opt.$1),
                    ),
                  ),
                const SizedBox(width: 8),
                Padding(
                  padding: const EdgeInsets.only(right: 6),
                  child: ChoiceChip(
                    label: const Text("全部分组"),
                    selected: _group.isEmpty,
                    onSelected: (_) => setState(() => _group = ""),
                  ),
                ),
                for (final entry in groups.entries)
                  Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: ChoiceChip(
                      label: Text("${entry.key} · ${entry.value}"),
                      selected: _group == entry.key,
                      onSelected: (_) => setState(() => _group = entry.key),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 8),
          Text(
            "共 ${games.length} 款",
            style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
          ),
          if (games.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 48),
              child: Center(child: Text("没有符合条件的游戏")),
            ),
          ...games.map((g) => GameCard(
                key: ValueKey(g.id),
                game: g,
                baseUrl: widget.baseUrl,
                onPlay: g.isDesktop ? () => _play(g) : null,
              )),
        ],
      ),
    );
  }
}
