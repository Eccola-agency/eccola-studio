/** Orden del feed de Instagram: la publicación más reciente arriba a la izquierda.
 *  Sin fecha primero (aún por programar), luego por fecha y hora descendente; empate → orden manual. */
export function feedSort<T extends { scheduled_date: string | null; scheduled_time?: string | null; grid_position: number }>(posts: T[]): T[] {
  return [...posts].sort((a, b) => {
    if (!a.scheduled_date !== !b.scheduled_date) return a.scheduled_date ? 1 : -1;
    const d = (b.scheduled_date ?? "").localeCompare(a.scheduled_date ?? "");
    if (d) return d;
    const t = (b.scheduled_time ?? "").localeCompare(a.scheduled_time ?? "");
    if (t) return t;
    return b.grid_position - a.grid_position;
  });
}
