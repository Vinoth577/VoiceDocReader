const fs = require("fs");

function readFileAsText(filePath) {
    if (!filePath) {
        return "";
    }

    return fs.readFileSync(filePath, "utf8");
}

module.exports = {
    readFileAsText
};
