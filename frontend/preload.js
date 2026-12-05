const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
    openPDF: () => ipcRenderer.invoke("open-pdf"),
    supportsVoiceRecognition: process.platform === "win32" || process.platform === "linux",
    startVoiceRecognition: () => ipcRenderer.invoke("start-voice-recognition"),
    stopVoiceRecognition: () => ipcRenderer.invoke("stop-voice-recognition"),
    onVoiceRecognitionEvent: (callback) => {
        const listener = (_event, message) => callback(message);
        ipcRenderer.on("voice-recognition-event", listener);
        return () => ipcRenderer.removeListener("voice-recognition-event", listener);
    }
});
