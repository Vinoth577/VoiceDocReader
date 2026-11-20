const path = require("path");

function normalizePdfPath(filePath) {
    if (!filePath) {
        return "";
    }

    return path.normalize(filePath);
}

module.exports = {
    normalizePdfPath
};
