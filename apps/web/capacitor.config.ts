import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "in.pothik.travel",
  appName: "Pothik",
  webDir: "dist",
  server: {
    androidScheme: "https",
    cleartext: false,
  },
  ios: {
    contentInset: "automatic",
    backgroundColor: "#FBF9F4",
  },
  android: {
    backgroundColor: "#FBF9F4",
    allowMixedContent: false,
  },
  plugins: {
    StatusBar: {
      overlaysWebView: false,
      style: "DARK",
      backgroundColor: "#FBF9F4",
    },
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: "#FBF9F4",
      showSpinner: false,
    },
  },
};

export default config;
