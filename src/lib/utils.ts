import clsx, { type ClassValue } from "clsx";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";

export const cn = (...c: ClassValue[]) => clsx(c);

export function fmtDate(d: string | null | undefined, pattern = "d MMM yyyy") {
  if (!d) return "—";
  try { return format(d.length <= 10 ? parseISO(d) : new Date(d), pattern, { locale: es }); } catch { return d; }
}

export function stripHtml(html: string | null | undefined) {
  if (!html) return "";
  return html
    .replace(/<br\s*\/?>(?=.)/gi, "\n")
    .replace(/<\/(p|li|h\d)>/gi, "\n")
    .replace(/<li>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function initials(name: string | null | undefined) {
  if (!name) return "·";
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]!.toUpperCase()).join("");
}

export function uid() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2);
}

export function safeFileName(name: string) {
  const dot = name.lastIndexOf(".");
  const base = (dot > 0 ? name.slice(0, dot) : name).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 60);
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "") : "";
  return `${Date.now()}-${base || "archivo"}${ext ? "." + ext : ""}`;
}

export function normalizeUrl(u: string | null | undefined) {
  if (!u) return null;
  const t = u.trim();
  if (!t) return null;
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

export function socialUrl(kind: string, value: string | null | undefined) {
  if (!value) return null;
  const v = value.trim();
  if (/^https?:\/\//i.test(v)) return v;
  const handle = v.replace(/^@/, "");
  switch (kind) {
    case "instagram": return `https://instagram.com/${handle}`;
    case "tiktok": return `https://www.tiktok.com/@${handle}`;
    case "facebook": return `https://facebook.com/${handle}`;
    case "linkedin": return `https://www.linkedin.com/company/${handle}`;
    case "pinterest": return `https://pinterest.com/${handle}`;
    default: return normalizeUrl(v);
  }
}

export function whatsappUrl(phone: string | null | undefined, message?: string | null) {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (!digits) return null;
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}

export function fileSize(b: number | null | undefined) {
  if (!b) return "—";
  if (b < 1024) return `${b} B`;
  if (b < 1024 ** 2) return `${(b / 1024).toFixed(0)} KB`;
  return `${(b / 1024 ** 2).toFixed(1)} MB`;
}

export function errMsg(e: unknown) {
  if (!e) return "Error desconocido";
  if (typeof e === "string") return e;
  if (typeof e === "object" && e && "message" in e) return String((e as { message: string }).message);
  return "Error desconocido";
}

export function money(n: number | null | undefined) {
  if (n == null) return "—";
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
}

/** Un pago pendiente con fecha vencida se muestra como vencido */
export function effectiveStatus(p: { status: string; due_date: string | null }) {
  if (p.status === "pending" && p.due_date && p.due_date < new Date().toISOString().slice(0, 10)) return "overdue";
  return p.status;
}
