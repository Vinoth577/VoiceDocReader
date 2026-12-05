const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const path = require("path");
const { spawn } = require("child_process");
const { pathToFileURL } = require("url");
const fs = require("fs");

let speechProcess = null;
const preferencesPath = path.join(app.getPath("userData"), "preferences.json");

function readPreferences() {
    try { return JSON.parse(fs.readFileSync(preferencesPath, "utf8")); }
    catch { return {}; }
}

function writePreferences(preferences) {
    fs.mkdirSync(path.dirname(preferencesPath), { recursive: true });
    fs.writeFileSync(preferencesPath, JSON.stringify(preferences, null, 2), "utf8");
}

function sendVoiceEvent(webContents, message) {
    if (!webContents.isDestroyed()) {
        webContents.send("voice-recognition-event", message);
    }
}

function stopVoiceRecognition() {
    if (speechProcess && !speechProcess.killed) {
        speechProcess.kill();
    }
    speechProcess = null;
}

function createWindow() {
    const win = new BrowserWindow({
        width: 1200,
        height: 820,
        minWidth: 900,
        minHeight: 650,
        backgroundColor: "#42527b",
        webPreferences: {
            preload: path.join(__dirname, "preload.js"),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: false
        }
    });

    win.setMenuBarVisibility(false);
    win.loadFile(path.join(__dirname, "../renderer/index.html"));
    win.on("closed", stopVoiceRecognition);
}

app.whenReady().then(() => {
    createWindow();

    app.on("activate", () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
        app.quit();
    }
});

ipcMain.handle("open-pdf", async () => {
    const result = await dialog.showOpenDialog({
        title: "Select a PDF document",
        properties: ["openFile"],
        filters: [{ name: "PDF Files", extensions: ["pdf"] }]
    });

    if (result.canceled || result.filePaths.length === 0) {
        return null;
    }

    return pathToFileURL(result.filePaths[0]).href;
});

ipcMain.handle("get-auto-listen", () => Boolean(readPreferences().autoListen));
ipcMain.handle("set-auto-listen", (_event, enabled) => {
    const preferences = readPreferences();
    preferences.autoListen = Boolean(enabled);
    writePreferences(preferences);
    return preferences.autoListen;
});

ipcMain.handle("start-voice-recognition", (event) => {
    if (process.platform !== "win32") {
        return { error: "Offline voice recognition is only available on Windows." };
    }

    if (speechProcess && !speechProcess.killed) {
        return { started: true, alreadyRunning: true };
    }

    const child = spawn("powershell.exe", [
        "-NoLogo",
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-File",
        path.join(__dirname, "../platform/windows-speech.ps1")
    ], {
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"]
    });

    speechProcess = child;
    let outputBuffer = "";
    let stoppedEventSent = false;
    let errorEventSent = false;

    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
        outputBuffer += chunk;
        const lines = outputBuffer.split(/\r?\n/);
        outputBuffer = lines.pop();

        for (const line of lines) {
            if (!line.trim()) {
                continue;
            }

            try {
                const message = JSON.parse(line);
                if (message.type === "stopped") {
                    stoppedEventSent = true;
                }
                if (message.type === "error") {
                    errorEventSent = true;
                }
                if (message.type === "result" && Number(message.confidence) < 0.35) {
                    sendVoiceEvent(event.sender, { type: "no-match", reason: "low-confidence" });
                } else {
                    sendVoiceEvent(event.sender, message);
                }
            } catch (error) {
                console.error("Invalid message from Windows speech recognizer:", error, line);
            }
        }
    });

    child.stderr.on("data", (chunk) => {
        console.error("Windows speech recognizer:", chunk.toString().trim());
    });

    child.on("error", (error) => {
        if (speechProcess === child) {
            speechProcess = null;
            sendVoiceEvent(event.sender, {
                type: "error",
                message: `Could not start Windows speech recognition: ${error.message}`
            });
            sendVoiceEvent(event.sender, { type: "stopped" });
        }
    });

    child.on("close", (code) => {
        const wasActiveProcess = speechProcess === child;
        if (wasActiveProcess) {
            speechProcess = null;
        }
        if (wasActiveProcess && !stoppedEventSent) {
            if (!errorEventSent) {
                sendVoiceEvent(event.sender, {
                    type: "error",
                    message: `Windows voice recognition stopped unexpectedly${code === null ? "" : ` (exit code ${code})`}.`
                });
            }
            sendVoiceEvent(event.sender, { type: "stopped", code });
        }
    });

    return { started: true };
});

ipcMain.handle("stop-voice-recognition", () => {
    stopVoiceRecognition();
});

app.on("will-quit", stopVoiceRecognition);
