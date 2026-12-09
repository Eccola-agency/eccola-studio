import { uid } from "./utils";
import type { PostFormat, Template } from "./types";

/** Convierte una plantilla de publicación en campos de post */
export function applyPostTemplate(t: Template) {
  const d = t.data as Record<string, unknown>;
  return {
    format: (t.kind === "carousel" ? "carousel" : t.kind === "reel" ? "reel" : (d.format as PostFormat) ?? "post"),
    hook: (d.hook as string) || null, cta: (d.cta as string) || null, hashtags: (d.hashtags as string) || null,
    design_notes: d.design_notes ? `<p>${String(d.design_notes)}</p>` : null,
    slides: t.kind === "carousel" ? Array.from({ length: Number(d.slides) || 5 }, () => ({ id: uid(), text: "" })) : [],
    scenes: t.kind === "reel" ? ((d.scenes as string[]) ?? []).map((s) => ({ id: uid(), description: s })) : [],
  };
}
