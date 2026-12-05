const spokenNumbers = {
    zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
    ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
    seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50,
    sixty: 60, seventy: 70, eighty: 80, ninety: 90
};

export function normalizeTranscript(text) {
    return String(text ?? "").toLocaleLowerCase().replace(/[’']/g, "").replace(/[^\p{L}\p{N}-]+/gu, " ").replace(/\s+/g, " ").trim();
}

function parseNumber(value) {
    const normalized = value.replace(/-/g, " ").replace(/\b(?:and)\b/g, " ").trim();
    if (/^\d+$/.test(normalized)) return Number(normalized);
    const words = normalized.split(/\s+/);
    let total = 0;
    let current = 0;
    for (const word of words) {
        if (Object.hasOwn(spokenNumbers, word)) current += spokenNumbers[word];
        else if (word === "hundred") current = Math.max(1, current) * 100;
        else if (word === "thousand") { total += Math.max(1, current) * 1000; current = 0; }
        else return null;
    }
    const valueNumber = total + current;
    return Number.isSafeInteger(valueNumber) ? valueNumber : null;
}

export function parseVoiceCommand(transcript) {
    const text = normalizeTranscript(transcript);
    const relativePage = text.match(/^(?:next|previous|prev) page (\d+(?:\s+\w+)*|[a-z-]+(?:\s+[a-z-]+)*)$/);
    if (relativePage) {
        const pageNumber = parseNumber(relativePage[1]);
        if (pageNumber !== null) return { type: "GO_TO_PAGE", pageNumber };
    }
    if (/^(?:next(?: page)?|go to next page|go next page)$/.test(text)) return { type: "NEXT_PAGE" };
    if (/^(?:previous(?: page)?|prev(?:ious)? page|go to previous page|go back|back)$/.test(text)) return { type: "PREVIOUS_PAGE" };
    if (/^(?:zoom in|increase zoom|larger)$/.test(text)) return { type: "ZOOM_IN" };
    if (/^(?:zoom out|decrease zoom|smaller)$/.test(text)) return { type: "ZOOM_OUT" };
    if (/^fit to width$/.test(text)) return { type: "FIT_WIDTH" };
    if (/^fit to height$/.test(text)) return { type: "FIT_HEIGHT" };
    const search = text.match(/^search(?: for)?\s+(.+)$/);
    if (search && search[1].trim()) return { type: "SEARCH", query: search[1].trim() };
    const page = text.match(/^(?:(?:go to|jump to)\s+)?(?:page\s+)?(?:(?:number|no)\s+)?(\d+(?:\s+\w+)*|[a-z-]+(?:\s+[a-z-]+)*)$/);
    if (page && /^(?:go to|jump to|page)\b/.test(text)) {
        const pageNumber = parseNumber(page[1]);
        if (pageNumber !== null) return { type: "GO_TO_PAGE", pageNumber };
    }
    return { type: "NO_MATCH" };
}

const commandExamples = [
    ["next page", { type: "NEXT_PAGE" }], ["go to next page", { type: "NEXT_PAGE" }],
    ["previous page", { type: "PREVIOUS_PAGE" }], ["go to previous page", { type: "PREVIOUS_PAGE" }],
    ["zoom in", { type: "ZOOM_IN" }], ["increase zoom", { type: "ZOOM_IN" }],
    ["zoom out", { type: "ZOOM_OUT" }], ["decrease zoom", { type: "ZOOM_OUT" }],
    ["fit to width", { type: "FIT_WIDTH" }], ["fit to height", { type: "FIT_HEIGHT" }]
];

function similarity(left, right) {
    const a = normalizeTranscript(left), b = normalizeTranscript(right);
    if (!a || !b) return 0;
    const row = Array.from({ length: b.length + 1 }, (_, index) => index);
    for (let i = 1; i <= a.length; i++) {
        let diagonal = row[0];
        row[0] = i;
        for (let j = 1; j <= b.length; j++) {
            const above = row[j];
            row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
            diagonal = above;
        }
    }
    return 1 - row[b.length] / Math.max(a.length, b.length);
}

export function findClosestVoiceCommand(transcript) {
    const exact = parseVoiceCommand(transcript);
    if (exact.type !== "NO_MATCH") return { command: exact, phrase: normalizeTranscript(transcript), confidence: 1 };
    let best = { command: exact, phrase: "", confidence: 0 };
    for (const [phrase, command] of commandExamples) {
        const confidence = similarity(transcript, phrase);
        if (confidence > best.confidence) best = { command, phrase, confidence };
    }
    return best;
}
