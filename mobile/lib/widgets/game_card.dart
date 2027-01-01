import 'package:material_ui/material_ui.dart';

import '../models/storefront.dart';
import '../services/box_api.dart';
import '../services/links.dart';

/// 目录里的单款游戏卡片：图标、标题、摘要、分组/体积、按平台给不同操作。
class GameCard extends StatelessWidget {
  final GameEntry game;
  final String baseUrl;
  final VoidCallback? onPlay;

  const GameCard({super.key, required this.game, required this.baseUrl, this.onPlay});

  Future<void> _open(BuildContext context, String url) async {
    final err = await openExternal(url);
    if (err != null && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(err)));
    }
  }

  Widget _icon(BuildContext context) {
    final url = gameIconUrl(game, baseUrl);
    final placeholder = Container(
      width: 52,
      height: 52,
      color: Theme.of(context).colorScheme.surfaceContainerHighest,
      child: const Icon(Icons.sports_esports_outlined, size: 28),
    );
    return ClipRRect(
      borderRadius: BorderRadius.circular(8),
      child: url.isEmpty
          ? placeholder
          : Image.network(
              url,
              width: 52,
              height: 52,
              fit: BoxFit.cover,
              errorBuilder: (_, _, _) => placeholder,
            ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final sizeText = game.sizeKb > 0 ? " · ${(game.sizeKb / 1024).toStringAsFixed(1)} MB" : "";
    return Card(
      margin: const EdgeInsets.symmetric(vertical: 6),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _icon(context),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              game.displayName,
                              style: theme.textTheme.titleMedium
                                  ?.copyWith(fontWeight: FontWeight.w700),
                            ),
                          ),
                          if (!game.isDesktop)
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                              decoration: BoxDecoration(
                                border: Border.all(color: theme.dividerColor),
                                borderRadius: BorderRadius.circular(4),
                              ),
                              child: Text("手机端", style: theme.textTheme.labelSmall),
                            ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        "${game.group} · ${game.groupLabel}$sizeText",
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: theme.colorScheme.onSurfaceVariant,
                          letterSpacing: 0.4,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            if (game.summary.isNotEmpty) ...[
              const SizedBox(height: 8),
              Text(
                game.summary,
                maxLines: 3,
                overflow: TextOverflow.ellipsis,
                style: theme.textTheme.bodyMedium?.copyWith(height: 1.55),
              ),
            ],
            const SizedBox(height: 10),
            Row(
              children: [
                if (game.isDesktop) ...[
                  FilledButton.icon(
                    onPressed: onPlay,
                    icon: const Icon(Icons.play_arrow_rounded, size: 18),
                    label: const Text("开始游戏"),
                    style: FilledButton.styleFrom(
                      visualDensity: VisualDensity.compact,
                    ),
                  ),
                  const SizedBox(width: 8),
                  TextButton(
                    onPressed: () => _open(context, game.pagesUrl),
                    child: const Text("在线试玩"),
                  ),
                ] else
                  OutlinedButton.icon(
                    onPressed: () => _open(context, game.pagesUrl),
                    icon: const Icon(Icons.open_in_new, size: 16),
                    label: const Text("仓库链接"),
                    style: OutlinedButton.styleFrom(
                      visualDensity: VisualDensity.compact,
                    ),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
