import { stripHtml } from "./utils";

const CTA_RE = /(👉|➡️|🔗|📍|📲|📩|\blink\b|\benlace\b|\bvisita|\bpide|\bordena|\breserva|\bagenda|\bescr[ií]be|\bmand[aá]|\bllama|\bcompra|\bdescubre|\bcomenta|\bguarda|\bcomparte|\betiqueta|\bs[ií]gue|\bdm\b|whatsapp|\bven\b|\bvisítanos|\baparta|\bcotiza|\bpregunta|\bescanea|\bhaz clic|\bcontáctanos|\bpídelo|\bpruébalo)/i;

const isHashtagLine = (l: string) => {
  const tokens = l.trim().split(/\s+/).filter(Boolean);
  return tokens.length > 0 && tokens.filter((t) => t.startsWith("#")).length / tokens.length >= 0.7;
};

export interface CaptionParts { hook: string; body: string; cta: string; hashtags: string }

/** Separa el copy out escrito “todo junto” en hook, cuerpo, CTA y hashtags para el entregable.
 *  Respeta los campos anteriores (hook, CTA, hashtags) si la publicación los tiene llenos. */
export function splitCaption(p: { copy_out: string | null; hook?: string | null; cta?: string | null; hashtags?: string | null }): CaptionParts {
  let lines = stripHtml(p.copy_out).split("\n").map((l) => l.trim()).filter(Boolean);
  const tags: string[] = [];
  lines = lines.filter((l) => (isHashtagLine(l) ? (tags.push(l), false) : true));
  // hashtags pegados al final de la última línea
  if (lines.length) {
    const last = lines[lines.length - 1]!;
    const m = last.match(/((?:\s*#[\p{L}\p{N}_]+)+)\s*$/u);
    if (m && m.index && m.index > 0) { tags.unshift(m[1]!.trim()); lines[lines.length - 1] = last.slice(0, m.index).trim(); }
  }
  let hook = (p.hook ?? "").trim();
  if (!hook && lines.length) hook = lines.shift()!;
  let cta = (p.cta ?? "").trim();
  if (!cta && lines.length >= 1 && CTA_RE.test(lines[lines.length - 1]!)) cta = lines.pop()!;
  const hashtags = [p.hashtags?.trim(), ...tags].filter(Boolean).join(" ");
  return { hook, body: lines.join("\n"), cta, hashtags };
}

/** Copy out completo en texto plano (incluye campos anteriores si existen) */
export function fullCaption(p: { copy_out: string | null; hook?: string | null; cta?: string | null; hashtags?: string | null }) {
  const text = stripHtml(p.copy_out);
  return [p.hook && !text.includes(p.hook) ? p.hook : null, text, p.cta && !text.includes(p.cta) ? p.cta : null, p.hashtags && !text.includes(p.hashtags) ? p.hashtags : null]
    .filter(Boolean).join("\n\n");
}
