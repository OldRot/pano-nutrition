import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.pano.nutrition',
  appName: 'Pano',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  },
  ios: {
    contentInset: 'always',
    scrollEnabled: true,
    limitsNavBarToVisibleBounds: true,
    preferredContentMode: 'mobile',
    allowsLinkPreview: false,
    overrideUserAgent: 'Pano/1.0.0 (iOS; Capacitor)'
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      launchAutoHide: true,
      backgroundColor: '#f3efe5',
      showSpinner: false,
      androidSplashResourceName: 'splash',
      iosSplashResourceName: 'splash'
    },
    StatusBar: {
      style: 'default',
      backgroundColor: '#f3efe5',
      overlaysWebView: false
    },
    Keyboard: {
      resize: 'body',
      style: 'dark',
      resizeOnFullScreen: true
    },
    CapacitorHttp: {
      enabled: true
    }
  }
};

export default config;
