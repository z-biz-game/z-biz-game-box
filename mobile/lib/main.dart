import 'dart:convert';

import 'package:material_ui/material_ui.dart';

import 'models/storefront.dart';
import 'screens/home_shell.dart';
import 'services/box_api.dart';
import 'services/storage.dart';
import 'theme/box_theme.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const BoxApp());
}

class BoxApp extends StatefulWidget {
  final BoxApi? api;
  final Storage? storage;

  const BoxApp({super.key, this.api, this.storage});

  @override
  State<BoxApp> createState() => _BoxAppState();
}

class _BoxAppState extends State<BoxApp> with WidgetsBindingObserver {
  late final BoxApi _api = widget.api ?? BoxApi();
  late final Storage _storage = widget.storage ?? Storage();

  String _baseUrl = kDefaultBaseUrl;
  Storefront? _storefront;
  bool _loading = true;
  bool _offline = false;
  String? _error;

  StorefrontConfig get _config => _storefront?.config ?? const StorefrontConfig();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _init();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // 切回前台：重拉门面，管理端刚改的上架/配置即时可见（静默，不打断阅读）。
    if (state == AppLifecycleState.resumed) {
      _load(silent: true);
    }
  }

  Future<void> _init() async {
    final saved = await _storage.readBaseUrl();
    if (saved != null) _baseUrl = saved;
    if (mounted) {
      setState(() {
        _loading = true;
      });
    }
    await _load();
  }

  Future<void> _load({bool silent = false}) async {
    if (mounted) {
      setState(() {
        _loading = true;
        if (!silent) _error = null;
      });
    }
    try {
      final resp = await _api.fetchStorefrontResponse(_baseUrl);
      await _storage.writeCache(resp.raw);
      if (!mounted) return;
      setState(() {
        _storefront = resp.storefront;
        _offline = false;
        _error = null;
      });
    } catch (e) {
      // 拉取失败：退回本机缓存门面（离线可逛），没缓存才报错。
      Storefront? cached;
      try {
        final raw = await _storage.readCache();
        if (raw != null && raw.isNotEmpty) {
          cached = Storefront.fromJson(jsonDecode(raw));
        }
      } catch (_) {
        cached = null;
      }
      if (!mounted) return;
      setState(() {
        if (cached != null) {
          _storefront = cached;
          _offline = true;
          _error = null;
        } else {
          _storefront = null;
          _offline = false;
          _error = e.toString();
        }
      });
    } finally {
      if (mounted) {
        setState(() => _loading = false);
      }
    }
  }

  Future<void> _saveBaseUrl(String url) async {
    final normalized = normalizeBaseUrl(url);
    await _storage.writeBaseUrl(normalized);
    if (mounted) setState(() => _baseUrl = normalized);
    await _load();
  }

  Future<void> _clearCache() async {
    await _storage.clearCache();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: _config.siteTitle,
      debugShowCheckedModeBanner: false,
      theme: buildBoxTheme(_config.theme),
      home: HomeShell(
        storefront: _storefront,
        config: _config,
        baseUrl: _baseUrl,
        offline: _offline,
        loading: _loading,
        error: _error,
        api: _api,
        onRefresh: () => _load(),
        onSaveBaseUrl: _saveBaseUrl,
        onClearCache: _clearCache,
      ),
    );
  }
}
