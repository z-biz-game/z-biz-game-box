import 'package:material_ui/material_ui.dart';

import '../models/storefront.dart';
import '../services/box_api.dart';
import '../services/links.dart';
import '../widgets/game_card.dart';
import 'player_screen.dart';

/// 头版：横幅 → 今日头条 → 其余网页游戏。
class FrontTab extends StatelessWidget {
  final Storefront? storefront;
  final String baseUrl;
  final Future<void> Function() onRefresh;

  const FrontTab({
    super.key,
    required this.storefront,
    required this.baseUrl,
    required this.onRefresh,
  });

  void _play(BuildContext context, GameEntry game) {
    Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => PlayerScreen(game: game, baseUrl: baseUrl)),
    );
  }

  Future<void> _openOnline(BuildContext context, GameEntry game) async {
    final err = await openExternal(game.pagesUrl);
    if (err != null && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(err)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final sf = storefront;
    if (sf == null) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        children: const [
          SizedBox(height: 120),
          Center(child: Text("还没有可显示的目录")),
        ],
      );
    }
    final theme = Theme.of(context);
    final lead = sf.featuredGame;
    final rest = sf.desktopGames.where((g) => g.id != lead?.id).toList(growable: false);

    return RefreshIndicator(
      onRefresh: onRefresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(14, 4, 14, 32),
        children: [
          if (sf.config.banner.isNotEmpty)
            Container(
              width: double.infinity,
              margin: const EdgeInsets.only(bottom: 10),
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: const Color(0xFFF6E7C6),
                border: Border.all(color: theme.dividerColor),
                borderRadius: BorderRadius.circular(6),
              ),
              child: Text(sf.config.banner, style: const TextStyle(fontSize: 12.5, height: 1.5)),
            ),
          if (lead != null) _LeadCard(
            game: lead,
            baseUrl: baseUrl,
            onPlay: () => _play(context, lead),
            onOnline: () => _openOnline(context, lead),
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Text("全部网页游戏", style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
              const SizedBox(width: 8),
              Text("${sf.desktopGames.length} 款", style: theme.textTheme.bodySmall),
              const Expanded(child: Divider(indent: 12)),
            ],
          ),
          ...rest.map((g) => GameCard(
                key: ValueKey(g.id),
                game: g,
                baseUrl: baseUrl,
                onPlay: () => _play(context, g),
              )),
        ],
      ),
    );
  }
}

class _LeadCard extends StatelessWidget {
  final GameEntry game;
  final String baseUrl;
  final VoidCallback onPlay;
  final VoidCallback onOnline;

  const _LeadCard({
    required this.game,
    required this.baseUrl,
    required this.onPlay,
    required this.onOnline,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final iconUrl = gameIconUrl(game, baseUrl);
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
              decoration: BoxDecoration(
                color: theme.colorScheme.primary.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(4),
              ),
              child: Text(
                "今日头条",
                style: theme.textTheme.labelSmall?.copyWith(
                  color: theme.colorScheme.primary,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
            const SizedBox(height: 10),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        game.displayName,
                        style: theme.textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w800),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        "${game.groupLabel} · ${(game.sizeKb / 1024).toStringAsFixed(1)} MB",
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: theme.colorScheme.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
                ),
                if (iconUrl.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(left: 12),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(10),
                      child: Image.network(
                        iconUrl,
                        width: 96,
                        height: 96,
                        fit: BoxFit.cover,
                        errorBuilder: (_, _, _) => Container(
                          width: 96,
                          height: 96,
                          color: theme.colorScheme.surfaceContainerHighest,
                          child: const Icon(Icons.sports_esports_outlined, size: 36),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
            if (game.summary.isNotEmpty) ...[
              const SizedBox(height: 10),
              Text(game.summary, style: theme.textTheme.bodyMedium?.copyWith(height: 1.7)),
            ],
            const SizedBox(height: 12),
            Row(
              children: [
                FilledButton.icon(
                  onPressed: onPlay,
                  icon: const Icon(Icons.play_arrow_rounded, size: 20),
                  label: const Text("开始游戏"),
                ),
                const SizedBox(width: 10),
                OutlinedButton(onPressed: onOnline, child: const Text("在线试玩")),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
