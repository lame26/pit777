// ONE store H5 Game SDK (v1.2.0) integration wrapper
// Official guide: https://onestore-dev.gitbook.io/dev/tools/web-sdk

export const ONESTORE_SDK_VERSION = 'v1.2.0';
const ONESTORE_SDK_CDN = `https://h5sdk.onestore.net/lib/${ONESTORE_SDK_VERSION}/onestore-h5-sdk.min.js`;

// TODO: ONEconsole > Apps > 777 (0001014917) > 수익화 > 인앱 광고 에서 발급받은 리워드 광고 ID 입력
export const ONESTORE_REWARDED_PLACEMENT_ID = '';

export interface OneStoreSafeArea {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface OneStoreInitInfo {
  playerId?: string;
  locale?: string;
  userCountry?: string;
  userLanguage?: string;
  ringerSilent?: boolean;
  safeArea?: OneStoreSafeArea;
  err?: string;
}

export interface OneStoreAdResult {
  status: 'rewarded' | 'completed' | 'dismissed' | 'failed';
  requestId?: string;
  reason?: string;
}

export interface OneStoreSDK {
  getSDKVersion(): string;
  getState(): string;
  initializeAsync(): Promise<OneStoreInitInfo>;
  setLoadingProgress(percentage: number): void;
  startGameAsync(): Promise<OneStoreInitInfo>;
  quit(): void;
  restart(): void;
  on(event: 'pause', fn: (payload: { reason: 'background' | 'ad' | 'payment' }) => void): void;
  on(event: 'resume', fn: (payload: { ringerSilent?: boolean }) => void): void;
  on(event: 'exit', fn: () => void): void;
  off(event: 'pause' | 'resume' | 'exit', fn?: (...args: unknown[]) => void): void;
  onBackPressed(handler: (() => boolean) | null): void;
  ads: {
    isSupported(type?: 'rewarded' | 'interstitial'): boolean;
    loadRewarded(opts: { placementId: string }): void;
    isReadyAsync(type: 'rewarded' | 'interstitial', placementId: string): Promise<boolean>;
    showRewardedAsync(opts: {
      placementId: string;
      requestId: string;
      timeoutMs?: number;
    }): Promise<OneStoreAdResult>;
  };
}

export interface OneStoreBootCallbacks {
  onPause: (reason: 'background' | 'ad' | 'payment') => void;
  onResume: (ringerSilent?: boolean) => void;
  onExit: () => void; // Must finish synchronously within 0.5s
  onBackPressed: () => boolean; // Must be synchronous (200ms limit)
  onReady?: (info: OneStoreInitInfo, supported: boolean) => void;
}

let bootPromise: Promise<boolean> | null = null;
let sdkInstance: OneStoreSDK | null = null;
let sdkSupported = false;
let initInfo: OneStoreInitInfo | null = null;

function getSdk(): OneStoreSDK | null {
  if (sdkInstance) return sdkInstance;
  if (typeof window === 'undefined') return null;
  const sdk = (window as unknown as { ONEstoreH5?: OneStoreSDK }).ONEstoreH5;
  if (sdk && typeof sdk.initializeAsync === 'function') {
    sdkInstance = sdk;
    return sdk;
  }
  return null;
}

export function isOneStoreRewardedAvailable(): boolean {
  const sdk = getSdk();
  if (!sdk || !sdkSupported) return false;
  if (!ONESTORE_REWARDED_PLACEMENT_ID) return false;
  return sdk.ads.isSupported('rewarded');
}

export function getOneStoreInitInfo(): OneStoreInitInfo | null {
  return initInfo;
}

function generateRequestId(placement: string): string {
  // NOTE: For production SSV postback security, issuing requestId from your game server
  // and mapping it to playerId is strongly recommended.
  const rand = Math.random().toString(36).slice(2, 10);
  return `777_${placement}_${Date.now()}_${rand}`;
}

async function loadSdkInstance(): Promise<OneStoreSDK | null> {
  if (typeof window === 'undefined') return null;
  const existing = getSdk();
  if (existing) return existing;
  try {
    const mod = (await import(/* @vite-ignore */ ONESTORE_SDK_CDN)) as {
      createSDK?: () => OneStoreSDK;
    };
    if (typeof mod?.createSDK === 'function') {
      // Do NOT reassign window.ONEstoreH5 — the SDK defines it with writable: false!
      const sdk = mod.createSDK();
      sdkInstance = sdk;
      return sdk;
    }
  } catch {
    // Offline or blocked CDN (e.g., local/Toss WebView without ONE store host)
  }
  return getSdk();
}

export function initOneStoreSDK(callbacks: OneStoreBootCallbacks): Promise<boolean> {
  if (bootPromise) return bootPromise;
  bootPromise = (async () => {
    const sdk = await loadSdkInstance();
    if (!sdk) {
      sdkSupported = false;
      callbacks.onReady?.({ err: 'Platform Not Supported' }, false);
      return false;
    }

    // 1. Register lifecycle listeners BEFORE initializeAsync()
    sdk.on('pause', (payload) => callbacks.onPause(payload?.reason ?? 'background'));
    sdk.on('resume', (payload) => callbacks.onResume(payload?.ringerSilent));
    sdk.on('exit', () => callbacks.onExit());
    sdk.onBackPressed(() => callbacks.onBackPressed());

    try {
      // 2. initializeAsync() -> resolves with `err` on unsupported environments
      const info = await sdk.initializeAsync();
      initInfo = info;
      if (info.err) {
        sdkSupported = false;
        callbacks.onReady?.(info, false);
        return false;
      }

      // 3. Report loading progress -> startGameAsync()
      sdk.setLoadingProgress(50);
      sdk.setLoadingProgress(100);
      await sdk.startGameAsync();
      sdkSupported = true;

      // 4. Preload rewarded ad early if placementId is configured
      if (ONESTORE_REWARDED_PLACEMENT_ID && sdk.ads.isSupported('rewarded')) {
        sdk.ads.loadRewarded({ placementId: ONESTORE_REWARDED_PLACEMENT_ID });
      }

      callbacks.onReady?.(info, true);
      return true;
    } catch {
      sdkSupported = false;
      callbacks.onReady?.({ err: 'init_failed' }, false);
      return false;
    }
  })();
  return bootPromise;
}

export async function showOneStoreRewardedAd(
  placementKey: string,
): Promise<{ ok: boolean; status: OneStoreAdResult['status'] | 'not_configured'; reason?: string; requestId?: string }> {
  const sdk = getSdk();
  if (!sdk || !sdkSupported || !sdk.ads.isSupported('rewarded')) {
    return { ok: false, status: 'failed', reason: 'platform_not_supported' };
  }
  if (!ONESTORE_REWARDED_PLACEMENT_ID) {
    return { ok: false, status: 'not_configured', reason: 'missing_placement_id' };
  }

  const requestId = generateRequestId(placementKey);
  const res = await sdk.ads.showRewardedAsync({
    placementId: ONESTORE_REWARDED_PLACEMENT_ID,
    requestId,
  });

  // Strict reward branch: ONLY status === 'rewarded' triggers reward UI.
  // In production with SSV, confirm reward grant via your game server postback using requestId.
  if (res.status === 'rewarded') {
    return { ok: true, status: 'rewarded', requestId: res.requestId ?? requestId };
  }
  return {
    ok: false,
    status: res.status,
    reason: res.reason,
    requestId: res.requestId ?? requestId,
  };
}
