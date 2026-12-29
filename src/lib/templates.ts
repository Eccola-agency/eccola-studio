import { uid } from "./utils";
import type { PostFormat, Template } from "./types";

/** Convierte una plantilla de publicación en campos de post */
export function applyPostTemplate(t: Template) {
  const d = t.data as Record<string, unknown>;
  return {
    format: (t.kind === "carousel" ? "carousel" : t.kind === "reel" ? "reel" : (d.format as PostFormat) ?? "post"),
    copy_out: [d.hook, d.cta, d.hashtags].filter(Boolean).length ? [d.hook, "", d.cta, d.hashtags].map((x) => `<p>${String(x ?? "")}</p>`).join("") : null,
    design_notes: d.design_notes ? `<p>${String(d.design_notes)}</p>` : null,
    slides: t.kind === "carousel" ? Array.from({ length: Number(d.slides) || 5 }, () => ({ id: uid(), text: "" })) : [],
    scenes: t.kind === "reel" ? ((d.scenes as string[]) ?? []).map((s) => ({ id: uid(), description: s })) : [],
  };
}
