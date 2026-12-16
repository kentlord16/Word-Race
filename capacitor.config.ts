import type { CapacitorConfig } from '@capacitor/cli';

// The native apps (iOS and Android) wrap the same web build in dist/.
// Before publishing: change appId to one you own in App Store Connect and Play
// Console, and set the real AdMob app IDs (see NEXT_STEPS.md).
const config: CapacitorConfig = {
  appId: 'app.wordtower',
  appName: 'Word Tower',
  webDir: 'dist',
  backgroundColor: '#4a22c4',
  plugins: {
    // Light status-bar text and icons over the game's dark purple, edge to edge.
    SystemBars: {
      style: 'DARK',
      initialViewportFitValueHint: 'cover',
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_icon',
      iconColor: '#6a3df0',
    },
  },
};

export default config;
