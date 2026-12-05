import test from "node:test";
import assert from "node:assert/strict";
import { normalizeTranscript, parseVoiceCommand, findClosestVoiceCommand } from "../src/renderer/voice-commands.mjs";

test("normalizes case, punctuation, and whitespace", () => {
    assert.equal(normalizeTranscript("  SEARCH, for   Annual Results! "), "search for annual results");
    assert.equal(normalizeTranscript(null), "");
});

test("parses page navigation phrases and spoken numbers", () => {
    for (const phrase of ["next", "Next page", "go to next page"]) {
        assert.deepEqual(parseVoiceCommand(phrase), { type: "NEXT_PAGE" });
    }
    for (const phrase of ["previous", "previous page", "go back"]) {
        assert.deepEqual(parseVoiceCommand(phrase), { type: "PREVIOUS_PAGE" });
    }
    assert.deepEqual(parseVoiceCommand("go to page 5"), { type: "GO_TO_PAGE", pageNumber: 5 });
    assert.deepEqual(parseVoiceCommand("next page 12"), { type: "GO_TO_PAGE", pageNumber: 12 });
    assert.deepEqual(parseVoiceCommand("previous page twenty one"), { type: "GO_TO_PAGE", pageNumber: 21 });
    assert.deepEqual(parseVoiceCommand("page number twenty one"), { type: "GO_TO_PAGE", pageNumber: 21 });
    assert.deepEqual(parseVoiceCommand("jump to page one hundred and two"), { type: "GO_TO_PAGE", pageNumber: 102 });
});

test("parses zoom and fit commands", () => {
    assert.deepEqual(parseVoiceCommand("zoom in"), { type: "ZOOM_IN" });
    assert.deepEqual(parseVoiceCommand("smaller"), { type: "ZOOM_OUT" });
    assert.deepEqual(parseVoiceCommand("fit to width"), { type: "FIT_WIDTH" });
    assert.deepEqual(parseVoiceCommand("FIT TO HEIGHT."), { type: "FIT_HEIGHT" });
});

test("preserves search phrases and rejects ambiguous speech", () => {
    assert.deepEqual(parseVoiceCommand("Search for quarterly results!"), { type: "SEARCH", query: "quarterly results" });
    assert.deepEqual(parseVoiceCommand("search annual report"), { type: "SEARCH", query: "annual report" });
    assert.deepEqual(parseVoiceCommand("five"), { type: "NO_MATCH" });
    assert.deepEqual(parseVoiceCommand("open the next page please"), { type: "NO_MATCH" });
});

test("suggests and scores the closest supported spoken command", () => {
    const close = findClosestVoiceCommand("next pagee");
    assert.equal(close.phrase, "next page");
    assert.ok(close.confidence >= 0.9);
    assert.deepEqual(close.command, { type: "NEXT_PAGE" });
    const distant = findClosestVoiceCommand("open the blue ocean");
    assert.ok(distant.phrase);
    assert.ok(distant.confidence < 0.9);
});
