import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import '../models/storefront.dart';

const String kDefaultBaseUrl = "https://box.zopc.top";

class BoxApiException implements Exception {
  final String message;
  const BoxApiException(this.message);
  @override
  String toString() => message;
}

/// 地址归一化：
/// - 去首尾空白与末尾斜杠
/// - 没写协议时：本机 / 私网 / 带端口（IPv4 或域名）按 http，其余按 https
String normalizeBaseUrl(String input) {
  var s = input.trim();
  if (s.isEmpty) return kDefaultBaseUrl;
  if (!RegExp(r'^[a-zA-Z][a-zA-Z0-9+.-]*://').hasMatch(s)) {
    final host = s.split('/').first;
    final isLocal = host.startsWith('localhost') ||
        host.startsWith('127.') ||
        host.startsWith('192.168.') ||
        host.startsWith('10.') ||
        RegExp(r'^172\.(1[6-9]|2\d|3[01])\.').hasMatch(host);
    s = (isLocal || host.contains(':')) ? 'http://$s' : 'https://$s';
  }
  while (s.endsWith('/')) {
    s = s.substring(0, s.length - 1);
  }
  return s;
}

/// 网页游戏在盒子服务上的托管地址（/games/`<id>`/）；手机端游戏与无托管前缀时退回目录里的链接。
String gamePlayUrl(GameEntry game, String baseUrl) {
  if (!game.isDesktop) return game.pagesUrl;
  final base = normalizeBaseUrl(baseUrl);
  if (base == kDefaultBaseUrl && baseUrl.trim().isEmpty) return game.pagesUrl;
  return "$base/games/${game.id}/";
}

/// 图标改走盒子同源 /games/`<id>`/…（目录里的 GitHub Pages 图标可能过期/404）；不满足条件原样返回。
String gameIconUrl(GameEntry game, String baseUrl) {
  if (!game.isDesktop || game.iconUrl.isEmpty) return game.iconUrl;
  if (game.pagesUrl.isEmpty || !game.iconUrl.startsWith(game.pagesUrl)) return game.iconUrl;
  final base = normalizeBaseUrl(baseUrl);
  final rel = game.iconUrl.substring(game.pagesUrl.length);
  return "$base/games/${game.id}/$rel";
}

class BoxApi {
  final http.Client _client;
  final Duration timeout;

  BoxApi({http.Client? client, this.timeout = const Duration(seconds: 8)})
      : _client = client ?? http.Client();

  Future<void> health(String baseUrl) async {
    final uri = Uri.parse('${normalizeBaseUrl(baseUrl)}/api/health');
    try {
      final res = await _client.get(uri).timeout(timeout);
      if (res.statusCode != 200) {
        throw BoxApiException("服务返回 HTTP ${res.statusCode}");
      }
      final data = jsonDecode(res.body);
      if (data is! Map || data['ok'] != true) {
        throw const BoxApiException("服务健康检查未通过");
      }
    } on BoxApiException {
      rethrow;
    } on TimeoutException {
      throw const BoxApiException("连接超时，请检查服务器地址或网络");
    } catch (_) {
      throw const BoxApiException("连不上服务，请检查服务器地址或网络");
    }
  }

  Future<({Storefront storefront, String raw})> fetchStorefrontResponse(String baseUrl) async {
    final uri = Uri.parse('${normalizeBaseUrl(baseUrl)}/api/storefront');
    http.Response res;
    try {
      res = await _client.get(uri).timeout(timeout);
    } on TimeoutException {
      throw const BoxApiException("连接超时，请检查服务器地址或网络");
    } catch (_) {
      throw const BoxApiException("连不上服务，请检查服务器地址或网络");
    }
    if (res.statusCode != 200) {
      throw BoxApiException("门面接口返回 HTTP ${res.statusCode}");
    }
    final raw = utf8.decode(res.bodyBytes);
    try {
      final decoded = jsonDecode(raw);
      return (storefront: Storefront.fromJson(decoded), raw: raw);
    } on FormatException catch (e) {
      throw BoxApiException("门面数据格式不对：${e.message}");
    }
  }

  Future<Storefront> fetchStorefront(String baseUrl) async =>
      (await fetchStorefrontResponse(baseUrl)).storefront;
}
