import "server-only";
import { Font, renderToBuffer } from "@react-pdf/renderer";
import { registerStdFonts } from "pdfkit";
import Helvetica from "pdfkit/standard-fonts/Helvetica";
import HelveticaBold from "pdfkit/standard-fonts/HelveticaBold";
import HelveticaOblique from "pdfkit/standard-fonts/HelveticaOblique";
import TimesRoman from "pdfkit/standard-fonts/TimesRoman";
import TimesBold from "pdfkit/standard-fonts/TimesBold";

// En Vercel el paquete se empaqueta y pdfkit ya no encuentra sus fuentes estándar: se registran explícitamente
registerStdFonts(Helvetica, HelveticaBold, HelveticaOblique, TimesRoman, TimesBold);
// Emojis de los captions (Twemoji)
Font.registerEmojiSource({ format: "png", url: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/" });
import { DeliverablePdf } from "./DeliverablePdf";
import { imageBuffers, type DeliverableData } from "../deliverables";

export async function renderDeliverablePdf(d: DeliverableData) {
  const paths = [d.brand?.logo_path, d.agency?.logo_path, ...d.posts.flatMap((p) => [p.cover_path, ...p.slides.map((s) => s.image_path)])].filter(Boolean) as string[];
  const imgs = await imageBuffers(d.urls, paths);
  return renderToBuffer(<DeliverablePdf d={d} imgs={imgs} />);
}

export function pdfResponse(buf: Buffer, filename: string, download: boolean) {
  const safe = filename.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9 _.-]+/g, "").trim() || "entregable";
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safe}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
