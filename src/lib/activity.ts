import type { Activity } from "./types";

export function describe(a: Activity) {
  const t = a.summary ? `“${a.summary}”` : "";
  if (a.action === "created") return `Nueva publicación ${t}`;
  if (a.action === "modified_after_approval") return a.summary ?? "Modificado tras aprobación";
  if (a.action.startsWith("status:")) {
    const s = a.action.slice(7);
    const map: Record<string, string> = {
      approved: "aprobada", changes_requested: "con cambios solicitados", pending_client: "enviada a aprobación",
      published: "publicada", scheduled: "programada", in_design: "pasó a diseño", internal_review: "en revisión interna",
      in_progress: "en desarrollo", idea: "regresó a idea", archived: "archivada",
    };
    return `${t} ${map[s] ?? s}`;
  }
  return `${a.action} ${t}`;
}
