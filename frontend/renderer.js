import * as pdfjsLib from "./node_modules/pdfjs-dist/build/pdf.mjs";

pdfjsLib.GlobalWorkerOptions.workerSrc = "./node_modules/pdfjs-dist/build/pdf.worker.mjs";

const canvas = document.getElementById("pdfCanvas");
const ctx = canvas.getContext("2d");
const emptyState = document.getElementById("emptyState");
const pageInfo = document.getElementById("pageInfo");
const prevBtn = document.getElementById("prevBtn");
const nextBtn = document.getElementById("nextBtn");
const zoomOutBtn = document.getElementById("zoomOutBtn");
const zoomInBtn = document.getElementById("zoomInBtn");
const readBtn = document.getElementById("readBtn");
const voiceBtn = document.getElementById("voiceBtn");
const voiceStatus = document.getElementById("voiceStatus");

const state = {
    pdf: null,
    pageNum: 1,
    zoom: 1.2,
    text: ""
};

let voiceListening = false;
const voiceSupported = window.electronAPI.supportsOfflineVoiceRecognition;

function setupVoiceRecognition() {
    if (!voiceSupported) {
        voiceStatus.textContent = "Windows offline voice recognition only";
        return;
    }

    voiceStatus.textContent = "Offline voice ready";
    window.electronAPI.onVoiceRecognitionEvent(handleVoiceRecognitionEvent);
}

function handleVoiceRecognitionEvent(event) {
    if (event.type === "ready") {
        voiceListening = true;
        voiceStatus.textContent = "Listening: say next page, previous page, or go to page 5";
        voiceBtn.textContent = "🎙️ Stop";
        return;
    }

    if (event.type === "result") {
        const transcript = event.text.trim().toLowerCase();
        voiceStatus.textContent = `Heard: ${transcript}`;
        applyVoiceCommand(transcript).catch((error) => {
            console.error("Failed to apply voice command:", error);
            voiceStatus.textContent = "Unable to apply voice command";
        });
        return;
    }

    if (event.type === "no-match") {
        voiceStatus.textContent = "No command recognized. Press Voice and try again.";
        return;
    }

    if (event.type === "error") {
        voiceStatus.textContent = event.message;
        console.error("Windows speech recognition error:", event.message);
        return;
    }

    if (event.type === "stopped") {
        voiceListening = false;
        voiceBtn.textContent = "🎙️ Voice";
        if (voiceStatus.textContent.startsWith("Listening:") || voiceStatus.textContent.startsWith("Starting")) {
            voiceStatus.textContent = "Offline voice ready";
        }
    }
}

const spokenNumberValues = {
    zero: 0,
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    eleven: 11,
    twelve: 12,
    thirteen: 13,
    fourteen: 14,
    fifteen: 15,
    sixteen: 16,
    seventeen: 17,
    eighteen: 18,
    nineteen: 19,
    twenty: 20,
    thirty: 30,
    forty: 40,
    fifty: 50,
    sixty: 60,
    seventy: 70,
    eighty: 80,
    ninety: 90
};

function parseSpokenPageNumber(value) {
    const normalized = value
        .toLowerCase()
        .replace(/-/g, " ")
        .replace(/\b(?:and|page|number)\b/g, " ")
        .trim();

    if (/^\d+$/.test(normalized)) {
        return Number(normalized);
    }

    const words = normalized.split(/\s+/);
    let total = 0;
    let current = 0;

    for (const word of words) {
        if (Object.prototype.hasOwnProperty.call(spokenNumberValues, word)) {
            current += spokenNumberValues[word];
        } else if (word === "hundred") {
            current = Math.max(1, current) * 100;
        } else if (word === "thousand") {
            total += Math.max(1, current) * 1000;
            current = 0;
        } else {
            return null;
        }
    }

    const pageNumber = total + current;
    return Number.isSafeInteger(pageNumber) && pageNumber > 0 ? pageNumber : null;
}

async function navigateFromVoice(pageNumber) {
    if (pageNumber < 1 || pageNumber > state.pdf.numPages) {
        voiceStatus.textContent = `Choose a page from 1 to ${state.pdf.numPages}`;
        return;
    }

    if (pageNumber === state.pageNum) {
        voiceStatus.textContent = `Already on page ${pageNumber}`;
        return;
    }

    try {
        await changePage(pageNumber);
        voiceStatus.textContent = `Moved to page ${pageNumber}`;
    } catch (error) {
        console.error("Failed to render requested page:", error);
        voiceStatus.textContent = `Could not open page ${pageNumber}`;
    }
}

async function applyVoiceCommand(command) {
    if (!state.pdf) {
        voiceStatus.textContent = "Open a PDF first";
        return;
    }

    if (voiceBtn.disabled) {
        return;
    }

    const normalized = command.trim().toLowerCase();

    const nextMatch = /\b(?:next(?: page)?|go forward|forward)\b/.test(normalized);
    const previousMatch = /\b(?:previous|prev|prior|back)(?: page)?\b|\bgo back\b/.test(normalized);
    const zoomInMatch = /\b(?:zoom in|increase zoom|larger)\b/.test(normalized);
    const zoomOutMatch = /\b(?:zoom out|decrease zoom|smaller)\b/.test(normalized);
    const readMatch = /\b(?:read page|read aloud|read this page|read it)\b/.test(normalized);
    const pageMatch = normalized.match(/\b(?:go to|jump to)\s+(.+)$/) || normalized.match(/\bpage\s+(.+)$/);

    if (previousMatch) {
        await navigateFromVoice(state.pageNum - 1);
        return;
    }

    if (nextMatch) {
        await navigateFromVoice(state.pageNum + 1);
        return;
    }

    if (zoomInMatch) {
        state.zoom = Math.min(2.5, Number((state.zoom + 0.2).toFixed(2)));
        renderPage().catch((error) => console.error("Failed to zoom in:", error));
        return;
    }

    if (zoomOutMatch) {
        state.zoom = Math.max(0.7, Number((state.zoom - 0.2).toFixed(2)));
        renderPage().catch((error) => console.error("Failed to zoom out:", error));
        return;
    }

    if (readMatch) {
        readCurrentPage();
        return;
    }

    const pageNumber = parseSpokenPageNumber(pageMatch ? pageMatch[1] : normalized);
    if (pageNumber !== null) {
        await navigateFromVoice(pageNumber);
        return;
    }

    voiceStatus.textContent = "Say next page, previous page, or go to page 5";
}

function toggleVoiceRecognition() {
    if (!voiceSupported) {
        voiceStatus.textContent = "Windows offline voice recognition only";
        return;
    }

    if (voiceListening) {
        window.electronAPI.stopVoiceRecognition();
        voiceListening = false;
        voiceStatus.textContent = "Offline voice ready";
        voiceBtn.textContent = "🎙️ Voice";
        return;
    }

    voiceStatus.textContent = "Starting Windows offline voice recognition...";
    voiceListening = true;
    voiceBtn.textContent = "🎙️ Stop";
    window.electronAPI.startVoiceRecognition().then((result) => {
        if (result?.error) {
            throw new Error(result.error);
        }
    }).catch((error) => {
        voiceListening = false;
        voiceBtn.textContent = "🎙️ Voice";
        voiceStatus.textContent = error.message || "Could not start offline voice recognition";
        console.error("Failed to start Windows speech recognition:", error);
    });
}

function announcePageNumber() {
    if (!state.pdf || !("speechSynthesis" in window)) {
        return;
    }

    const announcement = new SpeechSynthesisUtterance(`Page ${state.pageNum}`);
    announcement.lang = "en-US";
    announcement.rate = 1;
    announcement.pitch = 1;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(announcement);
}

function updatePageInfo() {
    if (!state.pdf) {
        pageInfo.textContent = "No document loaded";
        return;
    }

    pageInfo.textContent = `Page ${state.pageNum} / ${state.pdf.numPages}`;
}

function updateNavigationButtons() {
    prevBtn.disabled = !state.pdf || state.pageNum <= 1;
    nextBtn.disabled = !state.pdf || state.pageNum >= (state.pdf?.numPages || 1);
    zoomOutBtn.disabled = !state.pdf;
    zoomInBtn.disabled = !state.pdf;
    readBtn.disabled = !state.pdf;
    voiceBtn.disabled = !state.pdf || !voiceSupported;
}

async function changePage(pageNumber) {
    if (!state.pdf || pageNumber < 1 || pageNumber > state.pdf.numPages || pageNumber === state.pageNum) {
        return;
    }

    state.pageNum = pageNumber;
    await renderPage();
}

function setCanvasVisible(isVisible) {
    canvas.style.display = isVisible ? "block" : "none";
    emptyState.style.display = isVisible ? "none" : "grid";
}

async function renderPage() {
    if (!state.pdf) {
        return;
    }

    const page = await state.pdf.getPage(state.pageNum);
    const viewport = page.getViewport({ scale: state.zoom });

    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    canvas.style.width = `${viewport.width}px`;
    canvas.style.height = `${viewport.height}px`;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const renderContext = {
        canvasContext: ctx,
        viewport,
        intent: "display"
    };

    await page.render(renderContext).promise;

    const textContent = await page.getTextContent();
    state.text = textContent.items.map((item) => item.str).join(" ");
    updatePageInfo();
    updateNavigationButtons();
    announcePageNumber();
    setCanvasVisible(true);
}

async function loadPdf(pdfUrl) {
    state.pdf = await pdfjsLib.getDocument(pdfUrl).promise;
    state.pageNum = 1;
    state.zoom = 1.2;
    await renderPage();
}

async function openPdf() {
    const pdfUrl = await window.electronAPI.openPDF();

    if (!pdfUrl) {
        return;
    }

    try {
        await loadPdf(pdfUrl);
    } catch (error) {
        console.error("Failed to open PDF:", error);
        pageInfo.textContent = "Unable to load the selected file";
        setCanvasVisible(false);
    }
}

let readingActive = false;

function readCurrentPage() {
    if (!state.pdf || !state.text) {
        voiceStatus.textContent = "No readable text on this page";
        return;
    }

    if (readingActive) {
        window.speechSynthesis.cancel();
        readingActive = false;
        readBtn.textContent = "🔊 Read";
        readBtn.classList.remove("active");
        return;
    }

    const utterance = new SpeechSynthesisUtterance(state.text);
    utterance.lang = "en-US";
    utterance.rate = 1;
    utterance.pitch = 1;

    utterance.onend = () => {
        readingActive = false;
        readBtn.textContent = "🔊 Read";
        readBtn.classList.remove("active");
    };

    window.speechSynthesis.cancel();
    readingActive = true;
    readBtn.textContent = "⏹ Stop";
    readBtn.classList.add("active");
    window.speechSynthesis.speak(utterance);
}

function toggleReadCurrentPage() {
    readCurrentPage();
}


prevBtn.addEventListener("click", async () => {
    await changePage(state.pageNum - 1);
});

nextBtn.addEventListener("click", async () => {
    await changePage(state.pageNum + 1);
});

zoomOutBtn.addEventListener("click", async () => {
    if (!state.pdf) {
        return;
    }

    state.zoom = Math.max(0.7, Number((state.zoom - 0.2).toFixed(2)));
    await renderPage();
});

zoomInBtn.addEventListener("click", async () => {
    if (!state.pdf) {
        return;
    }

    state.zoom = Math.min(2.5, Number((state.zoom + 0.2).toFixed(2)));
    await renderPage();
});

readBtn.addEventListener("click", toggleReadCurrentPage);
voiceBtn.addEventListener("click", toggleVoiceRecognition);
document.getElementById("openBtn").addEventListener("click", openPdf);

document.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
        return;
    }

    const target = event.target;
    if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName))) {
        return;
    }

    if (event.key === "ArrowLeft" && state.pageNum > 1) {
        event.preventDefault();
        changePage(state.pageNum - 1).catch((error) => console.error("Failed to render previous page:", error));
    } else if (event.key === "ArrowRight" && state.pdf && state.pageNum < state.pdf.numPages) {
        event.preventDefault();
        changePage(state.pageNum + 1).catch((error) => console.error("Failed to render next page:", error));
    }
});

setupVoiceRecognition();
setCanvasVisible(false);
updateNavigationButtons();
updatePageInfo();
