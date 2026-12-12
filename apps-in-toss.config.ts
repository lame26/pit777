import { defineConfig } from '@apps-in-toss/web-framework/config';

/**
 * Apps in Toss (앱인토스) v3.13 미니앱 설정 파일
 * 콘솔에서 앱 등록 후 appName을 실제 앱 이름으로 맞춰 주세요.
 */
export default defineConfig({
  appName: process.env.VITE_TOSS_APP_NAME || 'pit777',
  permissions: [
    { name: 'clipboard', access: 'write' },
    { name: 'photos', access: 'write' },
  ],
  navigationBar: {
    withBackButton: true,
    withHomeButton: false,
    withTitle: true,
    transparentBackground: false,
    theme: 'dark',
  },
  webView: {
    allowsInlineMediaPlayback: true,
    bounces: false,
    pullToRefreshEnabled: false,
    overScrollMode: 'never',
    mediaPlaybackRequiresUserAction: false,
    allowsBackForwardNavigationGestures: false,
  },
  webBundleDir: 'dist',
});
