import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:game_box/models/storefront.dart';
import 'package:game_box/theme/box_theme.dart';
import 'package:game_box/widgets/game_card.dart';

GameEntry _game({required String platform}) => GameEntry(
      id: "g-one",
      displayName: "测试游戏",
      group: "A",
      groupLabel: "益智",
      platform: platform,
      summary: "一款用于测试的游戏简介。",
      pagesUrl: "https://github.com/z-biz-game/g-one",
      iconUrl: "",
      sizeKb: 2048,
      head: "abc",
      gitRef: "main",
      featured: false,
      published: true,
      order: 0,
    );

void main() {
  testWidgets('桌面游戏卡片显示「开始游戏」并回调 onPlay', (tester) async {
    var played = false;
    await tester.pumpWidget(MaterialApp(
      theme: buildBoxTheme(const StorefrontTheme()),
      home: Scaffold(
        body: GameCard(
          game: _game(platform: "desktop"),
          baseUrl: "https://box.zopc.top",
          onPlay: () => played = true,
        ),
      ),
    ));
    expect(find.text("测试游戏"), findsOneWidget);
    expect(find.text("开始游戏"), findsOneWidget);
    expect(find.text("在线试玩"), findsOneWidget);
    await tester.tap(find.text("开始游戏"));
    expect(played, isTrue);
  });

  testWidgets('手机端游戏卡片显示「仓库链接」且没有「开始游戏」', (tester) async {
    await tester.pumpWidget(MaterialApp(
      theme: buildBoxTheme(const StorefrontTheme()),
      home: Scaffold(
        body: GameCard(game: _game(platform: "mobile"), baseUrl: "https://box.zopc.top"),
      ),
    ));
    expect(find.text("仓库链接"), findsOneWidget);
    expect(find.text("开始游戏"), findsNothing);
    expect(find.text("手机端"), findsOneWidget);
  });
}
