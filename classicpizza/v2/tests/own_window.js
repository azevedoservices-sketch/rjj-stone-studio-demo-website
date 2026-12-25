// the window own.js opens in Electron
const { app, BrowserWindow } = require("electron");
app.whenReady().then(() => {
  const w = new BrowserWindow({
    width: +process.env.OWN_W,
    height: +process.env.OWN_H,
    useContentSize: true,
    webPreferences: { backgroundThrottling: false },
  });
  w.loadURL(process.env.OWN_URL);
});
app.on("window-all-closed", () => app.quit());
