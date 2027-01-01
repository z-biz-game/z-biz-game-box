import 'package:material_ui/material_ui.dart';

import '../models/storefront.dart';
import '../widgets/game_card.dart';

/// 手机端区：iOS / Android 专属游戏只做陈列，点按钮跳仓库。
class MobileTab extends StatelessWidget {
  final Storefront? storefront;
  final String baseUrl;
  final Future<void> Function() onRefresh;

  const MobileTab({
    super.key,
    required this.storefront,
    required this.baseUrl,
    required this.onRefresh,
  });

  @override
  Widget build(BuildContext context) {
    final sf = storefront;
    final theme = Theme.of(context);
    if (sf == null) {
      return const Center(child: Text("还没有可显示的目录"));
    }
    final mobile = sf.mobileGames;
    return RefreshIndicator(
      onRefresh: onRefresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(14, 4, 14, 32),
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              border: Border(left: BorderSide(color: theme.colorScheme.primary, width: 3)),
              color: theme.colorScheme.primary.withValues(alpha: 0.05),
            ),
            child: Text(
              "手机端（iOS / Android）专属游戏没有网页产物，本 App 只做陈列与取用 —— 点「仓库链接」在浏览器里查看仓库与安装说明。",
              style: theme.textTheme.bodySmall?.copyWith(height: 1.7),
            ),
          ),
          const SizedBox(height: 12),
          Text(
            "共 ${mobile.length} 款",
            style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
          ),
          ...mobile.map((g) => GameCard(
                key: ValueKey(g.id),
                game: g,
                baseUrl: baseUrl,
              )),
        ],
      ),
    );
  }
}
