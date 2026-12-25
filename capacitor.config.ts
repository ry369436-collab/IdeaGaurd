import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'edu.ideaguard.app',
  appName: 'IdeaGuard',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    // Allow HTTP calls during local emulator/LAN backend testing (disable for HTTPS-only production releases)
    cleartext: true,
  },
  android: {
    allowMixedContent: true,
  },
};

export default config;
