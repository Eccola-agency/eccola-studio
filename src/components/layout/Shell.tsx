"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  Bell, Building2, CalendarDays, CheckCircle2, ChevronLeft, FileStack, FolderKanban, Grid3x3, Home,
  ImageIcon, LayoutList, ListTodo, LogOut, Menu, Palette, Settings, Users, X, Share2, Sparkles, Wallet, Package,
} from "lucide-react";
import { SessionContext, type SessionCtx } from "@/lib/hooks";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn, fmtDate } from "@/lib/utils";
import { Avatar } from "@/components/ui";
import { Wordmark } from "./Wordmark";
import type { Client, Notification } from "@/lib/types";

const MAIN = [
  { href: "/", label: "Inicio", icon: Home },
  { href: "/clients", label: "Clientes", icon: Building2 },
  { href: "/projects", label: "Proyectos", icon: FolderKanban },
  { href: "/calendar", label: "Calendario", icon: CalendarDays },
  { href: "/content", label: "Contenido", icon: LayoutList },
  { href: "/grid", label: "Grid", icon: Grid3x3 },
  { href: "/library", label: "Biblioteca", icon: ImageIcon },
  { href: "/tasks", label: "Tareas", icon: ListTodo },
  { href: "/approvals", label: "Aprobaciones", icon: CheckCircle2 },
  { href: "/deliverables", label: "Entregables", icon: FileStack },
];

function clientNav(id: string) {
  const b = `/clients/${id}`;
  return [
    { href: b, label: "Resumen", icon: Home, exact: true },
    { href: `${b}/content`, label: "Parrilla", icon: LayoutList },
    { href: `${b}/calendar`, label: "Calendario", icon: CalendarDays },
    { href: `${b}/grid`, label: "Grid Instagram", icon: Grid3x3 },
    { href: `${b}/brand`, label: "Identidad de marca", icon: Palette },
    { href: `${b}/projects`, label: "Proyectos", icon: FolderKanban },
    { href: `${b}/tasks`, label: "Tareas", icon: ListTodo },
    { href: `${b}/library`, label: "Biblioteca", icon: ImageIcon },
    { href: `${b}/billing`, label: "Paquete y pagos", icon: Wallet },
    { href: `${b}/social`, label: "Redes sociales", icon: Share2 },
    { href: `${b}/deliverables`, label: "Entregables", icon: FileStack },
    { href: `${b}/team`, label: "Accesos", icon: Users },
  ];
}

export function Shell({ session, children }: { session: SessionCtx; children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const clientMatch = path.match(/^\/clients\/([0-9a-f-]{36})/);
  const clientId = clientMatch?.[1];
  const [client, setClient] = useState<Pick<Client, "id" | "trade_name" | "accent_color"> | null>(null);

  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!clientId) { setClient(null); return; }
    supabaseBrowser().from("clients").select("id, trade_name, accent_color").eq("id", clientId).single()
      .then(({ data }: { data: Pick<Client, "id" | "trade_name" | "accent_color"> | null }) => setClient(data));
  }, [clientId]);

  const items = clientId ? clientNav(clientId) : MAIN;
  const isActive = (href: string, exact?: boolean) => exact || href === "/" ? path === href : path === href || path.startsWith(href + "/");

  const nav = (
    <nav className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Link href="/"><Wordmark light logoUrl={session.agencyLogoUrl} name={session.agency?.trade_name ?? "eccola"} /></Link>
        <span className="ml-2 mt-1 text-[9px] font-semibold tracking-[.2em] text-lima">STUDIO</span>
      </div>
      {clientId && (
        <div className="mx-3 mb-3 rounded-xl bg-white/[.06] p-3">
          <Link href="/clients" className="mb-2 flex items-center gap-1 text-[11px] text-crema/50 hover:text-crema"><ChevronLeft className="h-3 w-3" /> Todos los clientes</Link>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: client?.accent_color ?? "#EB3772" }} />
            <span className="truncate text-sm font-medium text-crema">{client?.trade_name ?? "…"}</span>
          </div>
        </div>
      )}
      <ul className="scroll-thin flex-1 space-y-0.5 overflow-y-auto px-3">
        {items.map(({ href, label, icon: Icon, ...rest }) => {
          const active = isActive(href, "exact" in rest ? (rest as { exact?: boolean }).exact : false);
          return (
            <li key={href}>
              <Link href={href} className={cn("group flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] transition",
                active ? "bg-crema text-navy" : "text-crema/65 hover:bg-white/[.06] hover:text-crema")}>
                <Icon className={cn("h-4 w-4", active ? "text-rosa" : "text-crema/40 group-hover:text-crema/70")} strokeWidth={1.75} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="space-y-0.5 border-t border-white/[.08] p-3">
        {session.profile.role === "admin" && (
          <>
            <Link href="/settings" className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-[13px]", path.startsWith("/settings") && !path.includes("templates") && !path.includes("packages") ? "bg-crema text-navy" : "text-crema/65 hover:bg-white/[.06]")}>
              <Settings className="h-4 w-4 opacity-60" strokeWidth={1.75} /> Configuración
            </Link>
          </>
        )}
        {session.profile.role === "admin" && (
          <Link href="/settings/packages" className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-[13px]", path.startsWith("/settings/packages") ? "bg-crema text-navy" : "text-crema/65 hover:bg-white/[.06]")}>
            <Package className="h-4 w-4 opacity-60" strokeWidth={1.75} /> Paquetes
          </Link>
        )}
        <Link href="/settings/templates" className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-[13px]", path.startsWith("/settings/templates") ? "bg-crema text-navy" : "text-crema/65 hover:bg-white/[.06]")}>
          <Sparkles className="h-4 w-4 opacity-60" strokeWidth={1.75} /> Plantillas
        </Link>
        <div className="mt-2 flex items-center gap-2.5 rounded-lg px-3 py-2">
          <Avatar name={session.profile.full_name ?? session.profile.email} size={26} className="bg-rosa" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-crema">{session.profile.full_name ?? session.profile.email}</p>
            <p className="text-[10px] text-crema/45">{session.profile.role === "admin" ? "Administración" : "Colaborador"}</p>
          </div>
          <form action="/auth/signout" method="post" onSubmit={() => { try { localStorage.removeItem("eccola-signed-v1"); } catch {} }}>
            <button className="rounded p-1 text-crema/40 hover:text-crema" title="Cerrar sesión"><LogOut className="h-3.5 w-3.5" /></button>
          </form>
        </div>
      </div>
    </nav>
  );

  return (
    <SessionContext.Provider value={session}>
      <div className="min-h-screen lg:pl-[248px]">
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] bg-navy lg:block">{nav}</aside>
        {open && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-navy/40" onClick={() => setOpen(false)} />
            <aside className="absolute inset-y-0 left-0 w-[260px] animate-in bg-navy">
              <button className="absolute right-3 top-5 text-crema/60" onClick={() => setOpen(false)}><X className="h-5 w-5" /></button>
              {nav}
            </aside>
          </div>
        )}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line/70 bg-crema/85 px-5 backdrop-blur lg:px-10">
          <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Menú"><Menu className="h-5 w-5 text-navy" /></button>
          <div className="hidden text-xs text-carbon/45 lg:block">{fmtDate(new Date().toISOString(), "EEEE d 'de' MMMM")}</div>
          <Notifications userId={session.profile.id} />
        </header>
        <main className="mx-auto max-w-[1400px] px-5 py-8 lg:px-10 lg:py-10">{children}</main>
      </div>
    </SessionContext.Provider>
  );
}

export function Notifications({ userId }: { userId: string }) {
  const [items, setItems] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  const unread = items.filter((n) => !n.read_at).length;

  useEffect(() => {
    const sb = supabaseBrowser();
    const load = () => sb.from("notifications").select("*").order("created_at", { ascending: false }).limit(30)
      .then(({ data }: { data: Notification[] | null }) => setItems(data ?? []));
    load();
    const ch = sb.channel(`notif-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, load)
      .subscribe();
    const t = setInterval(load, 60_000);
    return () => { sb.removeChannel(ch); clearInterval(t); };
  }, [userId]);

  async function markAll() {
    const ids = items.filter((n) => !n.read_at).map((n) => n.id);
    if (!ids.length) return;
    await supabaseBrowser().from("notifications").update({ read_at: new Date().toISOString() }).in("id", ids);
    setItems((x) => x.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })));
  }

  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="relative rounded-lg p-2 text-carbon/60 hover:bg-carbon/5" aria-label="Notificaciones">
        <Bell className="h-4 w-4" />
        {unread > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rosa px-1 text-[9px] font-semibold text-white">{unread}</span>}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-40 mt-2 w-[340px] animate-in overflow-hidden rounded-xl border border-line bg-crema shadow-pop">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <p className="text-sm font-medium text-navy">Notificaciones</p>
              {unread > 0 && <button onClick={markAll} className="text-xs text-rosa">Marcar como leídas</button>}
            </div>
            <ul className="scroll-thin max-h-[420px] overflow-y-auto">
              {items.length === 0 && <li className="px-4 py-10 text-center text-sm text-carbon/45">Todo al día.</li>}
              {items.map((n) => (
                <li key={n.id}>
                  <Link href={n.link ?? "#"} onClick={() => setOpen(false)} className={cn("block border-b border-line/60 px-4 py-3 hover:bg-white/60", !n.read_at && "bg-white/70")}>
                    <div className="flex items-start gap-2">
                      {!n.read_at && <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rosa" />}
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-carbon">{n.title}</p>
                        {n.body && <p className="mt-0.5 line-clamp-2 text-xs text-carbon/55">{n.body}</p>}
                        <p className="mt-1 text-[10px] text-carbon/35">{fmtDate(n.created_at, "d MMM, HH:mm")}</p>
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
