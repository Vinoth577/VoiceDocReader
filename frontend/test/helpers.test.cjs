const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { normalizePdfPath } = require("../src/main/utils/backend.js");
const { readFileAsText } = require("../src/main/utils/filemanager.js");

test("normalizes PDF paths and treats an empty path as empty", () => {
    assert.equal(normalizePdfPath(""), "");
    assert.equal(normalizePdfPath("folder/../report.pdf"), path.normalize("folder/../report.pdf"));
});

test("reads a file as UTF-8 text and treats an empty path as empty", (t) => {
    assert.equal(readFileAsText(""), "");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "voicedoc-reader-test-"));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const file = path.join(dir, "sample.txt");
    fs.writeFileSync(file, "PDF text — café", "utf8");
    assert.equal(readFileAsText(file), "PDF text — café");
});
