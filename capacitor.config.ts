import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.flashdown.app',
  appName: 'FlashDown',
  webDir: 'dist',
  backgroundColor: '#121212',
  server: {
    androidScheme: 'https',
    hostname: 'localhost',
    allowNavigation: [
      'ais-pre-jgknkkj6zrdakx7unylmg6-156055627403.asia-east1.run.app',
      'ais-dev-jgknkkj6zrdakx7unylmg6-156055627403.asia-east1.run.app',
      'accounts.google.com',
      '*.firebaseapp.com',
      '*.googleapis.com',
    ],
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
