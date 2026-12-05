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
const viewerPanel = document.querySelector(".viewer-panel");
const searchInput = document.getElementById("searchInput");
const searchStatus = document.getElementById("searchStatus");
const searchPrevBtn = document.getElementById("searchPrevBtn");
const searchNextBtn = document.getElementById("searchNextBtn");
const fitWidthBtn = document.getElementById("fitWidthBtn");
const fitHeightBtn = document.getElementById("fitHeightBtn");

const documentState = {
    pdf: null,
    pageNum: 1,
    pageText: "",
    searchMatches: [],
    searchIndex: -1
};

const viewerState = {
    zoom: 1.2,
    fitMode: null,
    renderScale: 1
};

const listeningState = {
    active: false
};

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
        listeningState.active = true;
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
        listeningState.active = false;
        voiceBtn.textContent = "🎙️ Voice";
        voiceStatus.textContent = event.message;
        console.error("Windows speech recognition error:", event.message);
        return;
    }

    if (event.type === "stopped") {
        listeningState.active = false;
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
    if (pageNumber < 1 || pageNumber > documentState.pdf.numPages) {
        voiceStatus.textContent = `Choose a page from 1 to ${documentState.pdf.numPages}`;
        return;
    }

    if (pageNumber === documentState.pageNum) {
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
    if (!documentState.pdf) {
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
        await navigateFromVoice(documentState.pageNum - 1);
        return;
    }

    if (nextMatch) {
        await navigateFromVoice(documentState.pageNum + 1);
        return;
    }

    if (zoomInMatch) {
        setManualZoom(viewerState.zoom + 0.2).catch((error) => console.error("Failed to zoom in:", error));
        return;
    }

    if (zoomOutMatch) {
        setManualZoom(viewerState.zoom - 0.2).catch((error) => console.error("Failed to zoom out:", error));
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

    if (listeningState.active) {
        window.electronAPI.stopVoiceRecognition().catch((error) => {
            console.error("Failed to stop Windows speech recognition:", error);
            voiceStatus.textContent = "Could not stop voice recognition";
        });
        listeningState.active = false;
        voiceStatus.textContent = "Offline voice ready";
        voiceBtn.textContent = "🎙️ Voice";
        return;
    }

    voiceStatus.textContent = "Starting Windows offline voice recognition...";
    listeningState.active = true;
    voiceBtn.textContent = "🎙️ Stop";
    window.electronAPI.startVoiceRecognition().then((result) => {
        if (result?.error) {
            throw new Error(result.error);
        }
    }).catch((error) => {
        listeningState.active = false;
        voiceBtn.textContent = "🎙️ Voice";
        voiceStatus.textContent = error.message || "Could not start offline voice recognition";
        console.error("Failed to start Windows speech recognition:", error);
    });
}

function announcePageNumber() {
    if (!documentState.pdf || !("speechSynthesis" in window)) {
        return;
    }

    const announcement = new SpeechSynthesisUtterance(`Page ${documentState.pageNum}`);
    announcement.lang = "en-US";
    announcement.rate = 1;
    announcement.pitch = 1;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(announcement);
}

function updatePageInfo() {
    if (!documentState.pdf) {
        pageInfo.textContent = "No document loaded";
        return;
    }

    pageInfo.textContent = `Page ${documentState.pageNum} / ${documentState.pdf.numPages}`;
}

function updateNavigationButtons() {
    prevBtn.disabled = !documentState.pdf || documentState.pageNum <= 1;
    nextBtn.disabled = !documentState.pdf || documentState.pageNum >= (documentState.pdf?.numPages || 1);
    zoomOutBtn.disabled = !documentState.pdf;
    zoomInBtn.disabled = !documentState.pdf;
    fitWidthBtn.disabled = !documentState.pdf;
    fitHeightBtn.disabled = !documentState.pdf;
    readBtn.disabled = !documentState.pdf;
    voiceBtn.disabled = !documentState.pdf || !voiceSupported;
    updateSearchControls();
}

async function changePage(pageNumber) {
    if (!documentState.pdf || pageNumber < 1 || pageNumber > documentState.pdf.numPages || pageNumber === documentState.pageNum) {
        return;
    }

    documentState.pageNum = pageNumber;
    if (viewerState.fitMode) {
        viewerState.zoom = await calculateFitScale(documentState.pageNum, viewerState.fitMode);
    }
    await renderPage();
}

async function calculateFitScale(pageNumber, mode) {
    if (!documentState.pdf) return viewerState.zoom;
    const page = await documentState.pdf.getPage(pageNumber);
    const base = page.getViewport({ scale: 1 });
    const style = getComputedStyle(viewerPanel);
    const availableWidth = viewerPanel.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const availableHeight = viewerPanel.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const dimension = mode === "width" ? availableWidth / base.width : availableHeight / base.height;
    return Math.max(0.1, Math.min(5, dimension));
}

async function setFitMode(mode) {
    if (!documentState.pdf) return;
    viewerState.fitMode = mode;
    viewerState.zoom = await calculateFitScale(documentState.pageNum, mode);
    await renderPage();
}

async function setManualZoom(nextZoom) {
    if (!documentState.pdf) return;
    viewerState.fitMode = null;
    viewerState.zoom = Math.max(0.7, Math.min(2.5, Number(nextZoom.toFixed(2))));
    await renderPage();
}

async function searchDocument(query, direction = 1) {
    if (!documentState.pdf) return;
    const term = query.trim().toLocaleLowerCase();
    if (!term) {
        documentState.searchMatches = [];
        documentState.searchIndex = -1;
        searchStatus.textContent = "Enter text to search";
        updateSearchControls();
        return;
    }

    if (searchInput.dataset.query !== term) {
        documentState.searchMatches = [];
        for (let pageNumber = 1; pageNumber <= documentState.pdf.numPages; pageNumber += 1) {
            const page = await documentState.pdf.getPage(pageNumber);
            const content = await page.getTextContent();
            const text = content.items.map((item) => item.str).join(" ");
            const lowerText = text.toLocaleLowerCase();
            let offset = 0;
            while ((offset = lowerText.indexOf(term, offset)) !== -1) {
                documentState.searchMatches.push(pageNumber);
                offset += term.length;
            }
        }
        documentState.searchIndex = -1;
        searchInput.dataset.query = term;
    }

    if (!documentState.searchMatches.length) {
        searchStatus.textContent = `No matches for “${query.trim()}”`;
        updateSearchControls();
        return;
    }
    if (documentState.searchIndex < 0) {
        const currentMatch = documentState.searchMatches.findIndex((page) => page >= documentState.pageNum);
        documentState.searchIndex = currentMatch < 0 ? 0 : currentMatch;
    } else {
        documentState.searchIndex = (documentState.searchIndex + direction + documentState.searchMatches.length) % documentState.searchMatches.length;
    }
    await changePage(documentState.searchMatches[documentState.searchIndex]);
    searchStatus.textContent = `Match ${documentState.searchIndex + 1} of ${documentState.searchMatches.length} · page ${documentState.pageNum}`;
    updateSearchControls();
}

function updateSearchControls() {
    const hasPdf = Boolean(documentState.pdf);
    searchInput.disabled = !hasPdf;
    searchPrevBtn.disabled = !hasPdf || !documentState.searchMatches.length;
    searchNextBtn.disabled = !hasPdf || !documentState.searchMatches.length;
}

function setCanvasVisible(isVisible) {
    canvas.style.display = isVisible ? "block" : "none";
    emptyState.style.display = isVisible ? "none" : "grid";
}

async function renderPage() {
    if (!documentState.pdf) {
        return;
    }

    const page = await documentState.pdf.getPage(documentState.pageNum);
    const viewport = page.getViewport({ scale: viewerState.zoom });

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
    documentState.pageText = textContent.items.map((item) => item.str).join(" ");
    updatePageInfo();
    updateNavigationButtons();
    announcePageNumber();
    setCanvasVisible(true);
}

async function loadPdf(pdfUrl) {
    documentState.pdf = await pdfjsLib.getDocument(pdfUrl).promise;
    documentState.pageNum = 1;
    viewerState.zoom = 1.2;
    viewerState.fitMode = null;
    documentState.searchMatches = [];
    documentState.searchIndex = -1;
    delete searchInput.dataset.query;
    searchInput.value = "";
    searchStatus.textContent = "Enter text to search";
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
    if (!documentState.pdf || !documentState.pageText) {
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

    const utterance = new SpeechSynthesisUtterance(documentState.pageText);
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
    await changePage(documentState.pageNum - 1);
});

nextBtn.addEventListener("click", async () => {
    await changePage(documentState.pageNum + 1);
});

zoomOutBtn.addEventListener("click", async () => {
    if (!documentState.pdf) {
        return;
    }

    await setManualZoom(viewerState.zoom - 0.2);
});

zoomInBtn.addEventListener("click", async () => {
    if (!documentState.pdf) {
        return;
    }

    await setManualZoom(viewerState.zoom + 0.2);
});

fitWidthBtn.addEventListener("click", () => setFitMode("width").catch((error) => console.error("Failed to fit page to width:", error)));
fitHeightBtn.addEventListener("click", () => setFitMode("height").catch((error) => console.error("Failed to fit page to height:", error)));
searchInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        event.preventDefault();
        searchDocument(searchInput.value, event.shiftKey ? -1 : 1).catch((error) => {
            console.error("PDF search failed:", error);
            searchStatus.textContent = "Search could not be completed";
        });
    }
});
searchNextBtn.addEventListener("click", () => searchDocument(searchInput.value, 1));
searchPrevBtn.addEventListener("click", () => searchDocument(searchInput.value, -1));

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

    if (event.key === "ArrowLeft" && documentState.pageNum > 1) {
        event.preventDefault();
        changePage(documentState.pageNum - 1).catch((error) => console.error("Failed to render previous page:", error));
    } else if (event.key === "ArrowRight" && documentState.pdf && documentState.pageNum < documentState.pdf.numPages) {
        event.preventDefault();
        changePage(documentState.pageNum + 1).catch((error) => console.error("Failed to render next page:", error));
    }
});

setupVoiceRecognition();
window.addEventListener("resize", () => {
    if (documentState.pdf && viewerState.fitMode) {
        calculateFitScale(documentState.pageNum, viewerState.fitMode)
            .then((scale) => { viewerState.zoom = scale; return renderPage(); })
            .catch((error) => console.error("Failed to update fit mode after resize:", error));
    }
});
setCanvasVisible(false);
updateNavigationButtons();
updatePageInfo();
