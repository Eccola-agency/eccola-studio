import "server-only";
import ExcelJS from "exceljs";
import sharp from "sharp";
import { FORMATS, MONTHS } from "./constants";
import { stripHtml } from "./utils";
import type { Post } from "./types";

/** Estilo de la parrilla de referencia de ECCOLA (encabezado petróleo, texto blanco, filas altas con bordes) */
const HEADER_FILL = "FF0C3440";
const FONT = "Montserrat";
const COLS = [
  { key: "num", header: "NÚMERO DE\nPUBLICACIÓN", width: 15 },
  { key: "date", header: "FECHA DE\nPUBLICACIÓN", width: 14 },
  { key: "format", header: "FORMATO 1.1", width: 16 },
  { key: "pillar", header: "", width: 16 },
  { key: "copyIn", header: "COPY IN", width: 33 },
  { key: "copyOut", header: "COPY OUT", width: 37 },
  { key: "photo", header: "FOTO", width: 24 },
  { key: "notes", header: "COMENTARIOS/ INSPO", width: 26 },
] as const;
const ROW_HEIGHT = 118; // puntos (≈ la altura de la referencia)
const border = { style: "thin" as const, color: { argb: "FF000000" } };
const allBorders = { top: border, left: border, bottom: border, right: border };

export interface SheetInput {
  title: string;        // nombre del documento
  year: number;
  month: number;        // 1-12
  posts: Post[];        // vacío = plantilla en blanco
  blankRows?: number;
  images?: Record<string, string>; // ruta de Storage → URL firmada
}

async function thumb(url: string) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return await sharp(buf).rotate().resize({ width: 360, height: 450, fit: "cover" }).jpeg({ quality: 80 }).toBuffer();
  } catch { return null; }
}

export async function buildParrillaSheet(input: SheetInput) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "ECCOLA STUDIO";
  const label = `${MONTHS[input.month - 1]} ${input.year}`;
  const ws = wb.addWorksheet(label, { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = COLS.map((c) => ({ key: c.key, width: c.width }));
  ws.pageSetup = { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 };

  // Encabezado
  const head = ws.getRow(1);
  COLS.forEach((c, i) => { head.getCell(i + 1).value = c.header || null; });
  ws.mergeCells(1, 3, 1, 4); // FORMATO abarca C:D como en la referencia
  head.height = 36;
  head.eachCell({ includeEmpty: true }, (cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HEADER_FILL } };
    cell.font = { name: FONT, bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = allBorders;
  });

  const rows = input.posts.length
    ? input.posts.map((p, i) => ({
        num: p.number ?? i + 1,
        date: p.scheduled_date ? new Date(p.scheduled_date + "T12:00:00") : null,
        format: FORMATS[p.format],
        pillar: p.pillar ?? "",
        copyIn: [p.hook && `HOOK: ${p.hook}`, p.copy_in, ...(p.format === "carousel" ? p.slides.map((s, j) => `Slide ${j + 1}: ${s.text}${s.copy_in ? ` — ${s.copy_in}` : ""}`) : [])].filter(Boolean).join("\n"),
        copyOut: [stripHtml(p.copy_out), p.cta && `CTA: ${p.cta}`, p.hashtags].filter(Boolean).join("\n\n"),
        notes: [p.concept, p.visual_references, stripHtml(p.design_notes)].filter(Boolean).join("\n\n"),
        cover: p.cover_path ?? p.slides.find((s) => s.image_path)?.image_path ?? null,
      }))
    : Array.from({ length: input.blankRows ?? 12 }, (_, i) => ({ num: i + 1, date: null, format: "", pillar: "", copyIn: "", copyOut: "", notes: "", cover: null }));

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]!;
    const row = ws.getRow(i + 2);
    row.values = { num: r.num, date: r.date, format: r.format, pillar: r.pillar, copyIn: r.copyIn, copyOut: r.copyOut, photo: null, notes: r.notes };
    row.height = ROW_HEIGHT;
    row.eachCell({ includeEmpty: true }, (cell, col) => {
      if (col > COLS.length) return;
      cell.font = { name: FONT, size: col === 1 ? 12 : 9, bold: col === 1 };
      cell.alignment = { vertical: "middle", horizontal: col <= 4 ? "center" : "left", wrapText: true, indent: col <= 4 ? 0 : 1 };
      cell.border = allBorders;
    });
    row.getCell(2).numFmt = "dd/mm/yyyy";

    if (r.cover && input.images?.[r.cover]) {
      const img = await thumb(input.images[r.cover]);
      if (img) {
        const id = wb.addImage({ buffer: img as unknown as ExcelJS.Buffer, extension: "jpeg" });
        // Centrado dentro de la celda FOTO (columna G = índice 6)
        ws.addImage(id, { tl: { col: 6.15, row: i + 1.06 }, ext: { width: 118, height: 148 }, editAs: "oneCell" });
      }
    }
  }
  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}
