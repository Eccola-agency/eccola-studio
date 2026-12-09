import "server-only";
import { renderToBuffer } from "@react-pdf/renderer";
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
