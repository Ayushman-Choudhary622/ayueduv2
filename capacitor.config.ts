const config = {
  appId: "com.ayuedu.class10",
  appName: "AyuEdu",
  webDir: "capacitor-web",
  server: {
    url: "https://ayuedu3.vercel.app",
    cleartext: false,
    androidScheme: "https",
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
