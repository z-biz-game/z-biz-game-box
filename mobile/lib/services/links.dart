import 'package:url_launcher/url_launcher.dart';

/// 用系统浏览器打开外链；成功返回 null，失败返回给用户看的提示。
Future<String?> openExternal(String url) async {
  if (url.trim().isEmpty) return "链接为空";
  final uri = Uri.tryParse(url);
  if (uri == null) return "链接格式不对";
  try {
    final ok = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (ok) return null;
    return "没有可用的浏览器打开这个链接";
  } catch (_) {
    return "打不开链接";
  }
}
