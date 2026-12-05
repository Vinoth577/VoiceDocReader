const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
    openPDF: () => ipcRenderer.invoke("open-pdf"),
    supportsVoiceRecognition: process.platform === "win32" || process.platform === "linux",
    voicePlatform: process.platform,
    getAutoListen: () => ipcRenderer.invoke("get-auto-listen"),
    setAutoListen: (enabled) => ipcRenderer.invoke("set-auto-listen", Boolean(enabled)),
    startVoiceRecognition: () => ipcRenderer.invoke("start-voice-recognition"),
    stopVoiceRecognition: () => ipcRenderer.invoke("stop-voice-recognition"),
    onVoiceRecognitionEvent: (callback) => {
        const listener = (_event, message) => callback(message);
        ipcRenderer.on("voice-recognition-event", listener);
        return () => ipcRenderer.removeListener("voice-recognition-event", listener);
    }
});
