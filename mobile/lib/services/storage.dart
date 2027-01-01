import 'package:shared_preferences/shared_preferences.dart';

/// 本机持久化：服务器地址 + 最近一次成功拉取的门面 JSON（离线兜底）。
class Storage {
  static const _kBaseUrl = "box_base_url";
  static const _kCache = "box_storefront_cache_v1";

  Future<String?> readBaseUrl() async {
    final sp = await SharedPreferences.getInstance();
    final v = sp.getString(_kBaseUrl);
    return (v == null || v.trim().isEmpty) ? null : v;
  }

  Future<void> writeBaseUrl(String url) async {
    final sp = await SharedPreferences.getInstance();
    await sp.setString(_kBaseUrl, url);
  }

  Future<String?> readCache() async {
    final sp = await SharedPreferences.getInstance();
    return sp.getString(_kCache);
  }

  Future<void> writeCache(String json) async {
    final sp = await SharedPreferences.getInstance();
    await sp.setString(_kCache, json);
  }

  Future<void> clearCache() async {
    final sp = await SharedPreferences.getInstance();
    await sp.remove(_kCache);
  }
}
