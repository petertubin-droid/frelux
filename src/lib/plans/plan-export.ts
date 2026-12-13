/**
 * PNG and PDF downloads of a plan sheet, in the browser.
 *
 * Both rasterise the sheet SVG from plan-sheet.ts, so what prints is what the
 * tests check. The PNG is one floor at print resolution; the PDF is every floor
 * on its own page at the sheet's paper size, so the scale printed in the title
 * block holds when the page is printed at 100 %.
 */
import type { PlanSheet } from "./plan-sheet";

/** Print resolution for the raster, dots per inch. */
export const EXPORT_DPI = 200;

/** Draw a sheet onto a canvas at a resolution and return the canvas. */
export async function rasteriseSheet(
  sheet: PlanSheet,
  dpi = EXPORT_DPI,
): Promise<HTMLCanvasElement> {
  const pxPerMm = dpi / 25.4;
  const width = Math.round(sheet.widthMm * pxPerMm);
  const height = Math.round(sheet.heightMm * pxPerMm);
  const svg = sheet.svg.replace(
    /<svg ([^>]*?)width="[^"]+" height="[^"]+"/,
    `<svg $1width="${width}" height="${height}"`,
  );
  const url = URL.createObjectURL(
    new Blob([svg], { type: "image/svg+xml;charset=utf-8" }),
  );
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () =>
        reject(new Error("The drawing could not be rendered for export."));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser cannot draw the export.");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function sheetToPngBlob(
  sheet: PlanSheet,
  dpi = EXPORT_DPI,
): Promise<Blob> {
  const canvas = await rasteriseSheet(sheet, dpi);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("The PNG could not be made.")),
      "image/png",
    );
  });
}

const JSPDF_FORMAT: Record<PlanSheet["paper"], string> = {
  A4: "a4",
  A3: "a3",
  Letter: "letter",
};

export async function sheetsToPdfBlob(
  sheets: PlanSheet[],
  meta: { title?: string } = {},
  dpi = EXPORT_DPI,
): Promise<Blob> {
  if (sheets.length === 0) throw new Error("There is nothing to export.");
  const { jsPDF } = await import("jspdf");
  const first = sheets[0];
  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: JSPDF_FORMAT[first.paper],
  });
  if (meta.title)
    pdf.setProperties({ title: meta.title, creator: "FRELUX Plan Studio" });
  for (let index = 0; index < sheets.length; index += 1) {
    const sheet = sheets[index];
    if (index > 0) pdf.addPage(JSPDF_FORMAT[sheet.paper], "landscape");
    const canvas = await rasteriseSheet(sheet, dpi);
    pdf.addImage(
      canvas.toDataURL("image/png"),
      "PNG",
      0,
      0,
      sheet.widthMm,
      sheet.heightMm,
      undefined,
      "FAST",
    );
  }
  return pdf.output("blob");
}

/** Hand a blob to the browser as a download. */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
