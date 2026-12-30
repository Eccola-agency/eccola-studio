import type { PostFormat, PostStatus, ProjectStatus, TaskPriority, TaskStatus } from "./types";

export const BRAND = {
  rosa: "#EB3772",
  lima: "#C8D25E",
  carbon: "#252727",
  navy: "#152C44",
  crema: "#FAF5EF",
} as const;

export const POST_STATUS: Record<PostStatus, { label: string; dot: string; chip: string }> = {
  idea: { label: "Idea", dot: "bg-carbon/25", chip: "bg-carbon/[.06] text-carbon/70" },
  in_progress: { label: "En desarrollo", dot: "bg-navy/40", chip: "bg-navy/[.07] text-navy" },
  in_design: { label: "En diseño", dot: "bg-navy", chip: "bg-navy/[.12] text-navy" },
  internal_review: { label: "Revisión interna", dot: "bg-lima-deep", chip: "bg-lima/25 text-carbon" },
  pending_client: { label: "Pendiente cliente", dot: "bg-rosa", chip: "bg-rosa/10 text-rosa" },
  changes_requested: { label: "Cambios solicitados", dot: "bg-rosa ring-2 ring-rosa/30", chip: "bg-rosa text-white" },
  approved: { label: "Aprobado", dot: "bg-lima", chip: "bg-lima text-carbon" },
  scheduled: { label: "Programado", dot: "bg-navy ring-2 ring-lima", chip: "bg-navy text-crema" },
  published: { label: "Publicado", dot: "bg-carbon", chip: "bg-carbon text-crema" },
  archived: { label: "Archivado", dot: "bg-carbon/15", chip: "bg-carbon/[.04] text-carbon/40" },
};
export const POST_STATUS_ORDER: PostStatus[] = [
  "idea", "in_progress", "in_design", "internal_review", "pending_client",
  "changes_requested", "approved", "scheduled", "published", "archived",
];

export const FORMATS: Record<PostFormat, string> = {
  post: "Post", carousel: "Carrusel", reel: "Reel", story: "Historia", video: "Video", other: "Otro",
};

export const PLATFORMS: Record<string, string> = {
  instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", linkedin: "LinkedIn",
  pinterest: "Pinterest", youtube: "YouTube", x: "X", otra: "Otra",
};

export const PROJECT_STATUS: Record<ProjectStatus, string> = {
  planning: "Planeación", active: "En curso", on_hold: "En pausa", done: "Terminado", cancelled: "Cancelado",
};
export const PROJECT_KINDS = [
  "Gestión mensual de redes", "Campaña estacional", "Lanzamiento de producto", "Producción fotográfica",
  "Campaña de influencers", "Diseño de identidad", "Publicidad digital", "Contenido audiovisual", "Otro",
];

export const TASK_STATUS: Record<TaskStatus, string> = {
  todo: "Por hacer", in_progress: "En proceso", review: "En revisión", done: "Hecho",
};
export const TASK_PRIORITY: Record<TaskPriority, { label: string; cls: string }> = {
  low: { label: "Baja", cls: "text-carbon/50" },
  medium: { label: "Media", cls: "text-navy" },
  high: { label: "Alta", cls: "text-rosa" },
  urgent: { label: "Urgente", cls: "text-white bg-rosa px-1.5 rounded" },
};

export const ASSET_CATEGORIES: Record<string, string> = {
  logo: "Logos", foto: "Fotografías", video: "Videos", reel: "Reels", portada: "Portadas",
  diseno: "Diseños", plantilla: "Plantillas", referencia: "Referencias", moodboard: "Moodboards",
  marca: "Archivos de marca", documento: "Documentos", otro: "Otros",
};

export const MONTHS = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

export const BUCKET = "eccola";

export const PAYMENT_CONCEPT: Record<string, string> = { package: "Paquete", ads: "Pauta", other: "Otro" };
export const PAYMENT_STATUS: Record<string, { label: string; cls: string }> = {
  paid: { label: "Pagado", cls: "bg-lima text-carbon" },
  pending: { label: "Pendiente", cls: "bg-carbon/[.07] text-carbon/70" },
  overdue: { label: "Vencido", cls: "bg-rosa text-white" },
  cancelled: { label: "Cancelado", cls: "bg-carbon/[.04] text-carbon/40 line-through" },
};
export const FREQUENCY: Record<string, string> = { monthly: "Mensual", biweekly: "Quincenal" };
