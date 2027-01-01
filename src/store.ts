import { create } from "zustand";

import type { Catalog, InstallProgress, InstallRecord, StorefrontConfig } from "./types";

interface BoxState {
  catalog: Catalog | null;
  config: StorefrontConfig | null;
  installed: Record<string, InstallRecord>;
  progress: Record<string, InstallProgress>;
  root: string;
  error: string | null;
  loading: boolean;
  setCatalog: (c: Catalog) => void;
  setConfig: (c: StorefrontConfig) => void;
  setRoot: (r: string) => void;
  setInstalled: (list: InstallRecord[]) => void;
  setProgress: (p: InstallProgress) => void;
  clearProgress: (repo: string) => void;
  setError: (e: string | null) => void;
  setLoading: (v: boolean) => void;
}

export const useBox = create<BoxState>((set) => ({
  catalog: null,
  config: null,
  installed: {},
  progress: {},
  root: "",
  error: null,
  loading: true,
  setCatalog: (catalog) => set({ catalog }),
  setConfig: (config) => set({ config }),
  setRoot: (root) => set({ root }),
  setInstalled: (list) =>
    set({
      installed: Object.fromEntries(list.map((r) => [r.repo, r])),
    }),
  setProgress: (p) => set((s) => ({ progress: { ...s.progress, [p.repo]: p } })),
  clearProgress: (repo) =>
    set((s) => {
      const next = { ...s.progress };
      delete next[repo];
      return { progress: next };
    }),
  setError: (error) => set({ error }),
  setLoading: (loading) => set({ loading }),
}));
