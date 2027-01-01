import 'package:material_ui/material_ui.dart';
import 'package:webview_flutter/webview_flutter.dart';

import '../models/storefront.dart';
import '../services/box_api.dart';
import '../services/links.dart';

/// 内置游戏播放器：全屏 WebView 加载盒子托管的 `/games/<id>/`。
class PlayerScreen extends StatefulWidget {
  final GameEntry game;
  final String baseUrl;

  const PlayerScreen({super.key, required this.game, required this.baseUrl});

  @override
  State<PlayerScreen> createState() => _PlayerScreenState();
}

class _PlayerScreenState extends State<PlayerScreen> {
  late final WebViewController _controller;
  int _progress = 0;
  bool _loading = true;
  String? _error;
  late final String _url;

  @override
  void initState() {
    super.initState();
    _url = gamePlayUrl(widget.game, widget.baseUrl);
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(const Color(0xFFF4EFE3))
      ..setNavigationDelegate(
        NavigationDelegate(
          onProgress: (p) {
            if (mounted) setState(() => _progress = p);
          },
          onPageStarted: (_) {
            if (mounted) setState(() => _error = null);
          },
          onPageFinished: (_) {
            if (mounted) setState(() => _loading = false);
          },
          onWebResourceError: (e) {
            if (e.isForMainFrame ?? true) {
              if (mounted) {
                setState(() {
                  _loading = false;
                  _error = "页面加载失败：${e.description}";
                });
              }
            }
          },
        ),
      )
      ..loadRequest(Uri.parse(_url));
  }

  void _reload() {
    setState(() {
      _error = null;
      _loading = true;
      _progress = 0;
    });
    _controller.reload();
  }

  Future<void> _openExternal() async {
    final err = await openExternal(_url);
    if (err != null && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(err)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop) return;
        try {
          if (await _controller.canGoBack()) {
            await _controller.goBack();
            return;
          }
        } catch (_) {}
        if (context.mounted) Navigator.of(context).pop();
      },
      child: Scaffold(
        appBar: AppBar(
          title: Text(widget.game.displayName, overflow: TextOverflow.ellipsis),
          actions: [
            IconButton(
              tooltip: "刷新",
              onPressed: _reload,
              icon: const Icon(Icons.refresh),
            ),
            IconButton(
              tooltip: "用外部浏览器打开",
              onPressed: _openExternal,
              icon: const Icon(Icons.open_in_browser),
            ),
          ],
        ),
        body: Stack(
          children: [
            WebViewWidget(controller: _controller),
            if (_loading && _progress < 100)
              Positioned(
                top: 0,
                left: 0,
                right: 0,
                child: LinearProgressIndicator(
                  value: _progress > 0 ? _progress / 100.0 : null,
                  color: theme.colorScheme.primary,
                ),
              ),
            if (_error != null)
              Container(
                color: theme.colorScheme.surface.withValues(alpha: 0.94),
                alignment: Alignment.center,
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.wifi_off, size: 40, color: theme.colorScheme.primary),
                    const SizedBox(height: 12),
                    Text(_error!, textAlign: TextAlign.center),
                    const SizedBox(height: 8),
                    Text(_url, style: theme.textTheme.bodySmall),
                    const SizedBox(height: 16),
                    FilledButton(onPressed: _reload, child: const Text("重试")),
                    const SizedBox(height: 8),
                    TextButton(onPressed: _openExternal, child: const Text("用外部浏览器打开")),
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }
}
