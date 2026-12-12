export const META_STORAGE_KEY = 'debt_pit_meta_v1';

export interface DebtPitMeta {
  unlockedDrawers: number; // 0..4 (DL 4, 5, 6, 7)
  drawerSavedCharms: (string | null)[]; // length 4
  discoveredCharms: string[];
  bestDeadline: number;
  escapeCount: number;
  endlessUnlocked: boolean;
}

export function createDefaultMeta(): DebtPitMeta {
  return {
    unlockedDrawers: 0,
    drawerSavedCharms: [null, null, null, null],
    discoveredCharms: [],
    bestDeadline: 1,
    escapeCount: 0,
    endlessUnlocked: false,
  };
}

export function loadMeta(): DebtPitMeta {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return createDefaultMeta();
    const raw = window.localStorage.getItem(META_STORAGE_KEY);
    if (!raw) return createDefaultMeta();
    const parsed = JSON.parse(raw) as Partial<DebtPitMeta>;
    const saved = Array.isArray(parsed.drawerSavedCharms)
      ? parsed.drawerSavedCharms.slice(0, 4).map((x) => (typeof x === 'string' ? x : null))
      : [null, null, null, null];
    while (saved.length < 4) saved.push(null);
    return {
      unlockedDrawers: Math.max(0, Math.min(4, Number(parsed.unlockedDrawers) || 0)),
      drawerSavedCharms: saved,
      discoveredCharms: Array.isArray(parsed.discoveredCharms)
        ? Array.from(new Set(parsed.discoveredCharms.filter((x): x is string => typeof x === 'string')))
        : [],
      bestDeadline: Math.max(1, Number(parsed.bestDeadline) || 1),
      escapeCount: Math.max(0, Number(parsed.escapeCount) || 0),
      endlessUnlocked: Boolean(parsed.endlessUnlocked),
    };
  } catch {
    return createDefaultMeta();
  }
}

export function saveMeta(meta: DebtPitMeta): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // ignore quota/private mode errors
  }
}

export function recordDiscoveredCharms(meta: DebtPitMeta, ids: string[]): DebtPitMeta {
  const set = new Set(meta.discoveredCharms);
  let changed = false;
  for (const id of ids) {
    if (id && !set.has(id)) {
      set.add(id);
      changed = true;
    }
  }
  if (!changed) return meta;
  const next: DebtPitMeta = { ...meta, discoveredCharms: Array.from(set) };
  saveMeta(next);
  return next;
}
