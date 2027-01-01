import 'package:material_ui/material_ui.dart';
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:game_box/models/storefront.dart';
import 'package:game_box/services/box_api.dart';
import 'package:game_box/theme/box_theme.dart';

const _sample = '''
{
  "config": {
    "site_title": "测试盒子",
    "site_kicker": "kicker",
    "site_en": "TEST BOX",
    "banner": "横幅文案",
    "theme": {"paper": "#ffffff", "accent": "#123456"}
  },
  "updated_at": "2027-01-01T00:00:00Z",
  "catalog": {
    "generated_at": "2026-11-16",
    "counts": {"total": 3, "desktop": 2, "mobile": 1},
    "groups": [{"code": "A", "label": "益智", "count": 2}],
    "games": [
      {"id": "g-one", "display_name": "一号", "group": "A", "group_label": "益智",
       "platform": "desktop", "summary": "s1", "pages_url": "https://z-biz-game.github.io/g-one/",
       "icon_url": "https://z-biz-game.github.io/g-one/icons/icon.png", "size_kb": 2048,
       "featured": false, "published": true, "order": 0},
      {"id": "g-two", "display_name": "二号", "group": "A", "group_label": "益智",
       "platform": "desktop", "summary": "s2", "pages_url": "https://z-biz-game.github.io/g-two/",
       "icon_url": "", "size_kb": 1024, "featured": true, "published": true, "order": 1},
      {"id": "m-one", "display_name": "手机", "group": "B", "group_label": "手机",
       "platform": "mobile", "summary": "s3", "pages_url": "https://github.com/z-biz-game/m-one",
       "icon_url": "", "size_kb": 0, "featured": false, "published": true, "order": 2}
    ]
  }
}
''';

void main() {
  group('门面解析', () {
    test('解析配置、目录与头条', () {
      final sf = Storefront.fromJson(jsonDecode(_sample));
      expect(sf.config.siteTitle, "测试盒子");
      expect(sf.config.theme.accent, "#123456");
      expect(sf.config.theme.paper, "#ffffff");
      expect(sf.catalog.games.length, 3);
      expect(sf.desktopGames.length, 2);
      expect(sf.mobileGames.length, 1);
      expect(sf.featuredGame?.id, "g-two", reason: "优先取 featured 标记的桌面游戏");
      expect(sf.updatedAt, "2027-01-01T00:00:00Z");
    });

    test('缺字段兜底；缺 catalog.games 抛 FormatException', () {
      final sf = Storefront.fromJson({"catalog": {"games": [{"id": "x"}]}});
      expect(sf.config.siteTitle, "游戏盒子");
      expect(sf.catalog.games.single.displayName, "x");
      expect(sf.catalog.games.single.platform, "desktop");
      expect(() => Storefront.fromJson({"catalog": {}}), throwsFormatException);
      expect(() => Storefront.fromJson("oops"), throwsFormatException);
    });
  });

  group('地址拼接', () {
    test('normalizeBaseUrl', () {
      expect(normalizeBaseUrl(""), kDefaultBaseUrl);
      expect(normalizeBaseUrl("  https://box.zopc.top/// "), "https://box.zopc.top");
      expect(normalizeBaseUrl("192.168.31.136:30980"), "http://192.168.31.136:30980");
      expect(normalizeBaseUrl("http://localhost:5287/"), "http://localhost:5287");
      expect(normalizeBaseUrl("box.zopc.top"), "https://box.zopc.top");
      expect(normalizeBaseUrl("10.0.0.5"), "http://10.0.0.5");
    });

    test('gamePlayUrl：桌面走托管 /games/<id>/，手机端给仓库链接', () {
      final sf = Storefront.fromJson(jsonDecode(_sample));
      final one = sf.desktopGames[0];
      final mobile = sf.mobileGames[0];
      expect(gamePlayUrl(one, "https://box.zopc.top/"), "https://box.zopc.top/games/g-one/");
      expect(gamePlayUrl(one, "http://192.168.31.136:30980"), "http://192.168.31.136:30980/games/g-one/");
      expect(gamePlayUrl(mobile, "https://box.zopc.top"), mobile.pagesUrl);
    });

    test('gameIconUrl：Pages 图标改走同源 /games/<id>/，其余原样', () {
      final sf = Storefront.fromJson(jsonDecode(_sample));
      final one = sf.desktopGames[0];
      final two = sf.desktopGames[1];
      expect(
        gameIconUrl(one, "https://box.zopc.top"),
        "https://box.zopc.top/games/g-one/icons/icon.png",
      );
      expect(gameIconUrl(two, "https://box.zopc.top"), "");
      final sf2 = Storefront.fromJson(jsonDecode(_sample.replaceFirst(
        'https://z-biz-game.github.io/g-one/icons/icon.png',
        'https://example.com/elsewhere.png',
      )));
      expect(gameIconUrl(sf2.desktopGames[0], "https://box.zopc.top"), "https://example.com/elsewhere.png");
    });

    test('parseHexColor', () {
      expect(parseHexColor("#123456"), const Color(0xFF123456));
      expect(parseHexColor("bad"), const Color(0xFF8C2F2F));
    });
  });
}
