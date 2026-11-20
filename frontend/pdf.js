import * as pdfjsLib from "pdfjs-dist/build/pdf";

pdfjsLib.GlobalWorkerOptions.workerSrc =
    "node_modules/pdfjs-dist/build/pdf.worker.mjs";

export async function loadPDF(filePath) {

    const pdf = await pdfjsLib.getDocument(filePath).promise;

    const page = await pdf.getPage(1);

    const scale = 1.5;

    const viewport = page.getViewport({ scale });

    const canvas = document.getElementById("pdfCanvas");

    const context = canvas.getContext("2d");

    canvas.width = viewport.width;
    canvas.height = viewport.height;

    await page.render({
        canvasContext: context,
        viewport: viewport
    }).promise;

}