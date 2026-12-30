"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { CalendarDays, FileStack, FolderOpen, Grid3x3, Home, LogOut, Mail, MessageCircle } from "lucide-react";
import { Notifications } from "@/components/layout/Shell";
import { Wordmark } from "@/components/layout/Wordmark";
import { SessionContext } from "@/lib/hooks";
import { cn, whatsappUrl } from "@/lib/utils";
import type { AgencySettings, Profile } from "@/lib/types";

export interface PortalClient { id: string; trade_name: string; greeting_name: string | null; accent_color: string | null; logoUrl: string | null }
const Ctx = createContext<{ client: PortalClient | null; clients: PortalClient[] }>({ client: null, clients: [] });
export const usePortal = () => useContext(Ctx);
const KEY = "eccola.portal.client";

const NAV = [
  { href: "/portal", label: "Inicio", icon: Home },
  { href: "/portal/calendar", label: "Calendario", icon: CalendarDays },
  { href: "/portal/grid", label: "Feed", icon: Grid3x3 },
  { href: "/portal/deliverables", label: "Entregables", icon: FileStack },
  { href: "/portal/files", label: "Archivos", icon: FolderOpen },
];

export function PortalShell({ profile, agency, agencyLogoUrl, clients, children }: { profile: Profile; agency: AgencySettings | null; agencyLogoUrl: string | null; clients: PortalClient[]; children: ReactNode }) {
  const path = usePathname();
  const [cid, setCid] = useState<string | null>(null);
  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(KEY); } catch { /* almacenamiento no disponible */ }
    setCid(clients.find((c) => c.id === saved)?.id ?? clients[0]?.id ?? null);
  }, [clients]);
  const client = clients.find((c) => c.id === cid) ?? null;
  const wa = whatsappUrl(agency?.whatsapp, agency?.whatsapp_message);

  return (
    <SessionContext.Provider value={{ profile, agency, agencyLogoUrl }}>
      <Ctx.Provider value={{ client, clients }}>
        <div className="min-h-screen pb-20 md:pb-0">
          <header className="sticky top-0 z-20 border-b border-line/70 bg-crema/90 backdrop-blur">
            <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-5">
              {client?.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={client.logoUrl} alt={client.trade_name} className="h-9 w-auto max-w-[140px] object-contain" />
              ) : <span className="display text-xl text-navy">{client?.trade_name ?? "Portal"}</span>}
              {clients.length > 1 && (
                <select value={cid ?? ""} onChange={(e) => { setCid(e.target.value); try { localStorage.setItem(KEY, e.target.value); } catch { /* */ } }} className="rounded-lg border border-line bg-white px-2 py-1 text-xs">
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.trade_name}</option>)}
                </select>
              )}
              <nav className="ml-6 hidden items-center gap-1 md:flex">
                {NAV.map((n) => (
                  <Link key={n.href} href={n.href} className={cn("rounded-lg px-3 py-1.5 text-sm", (n.href === "/portal" ? path === n.href : path.startsWith(n.href)) ? "bg-navy text-crema" : "text-carbon/60 hover:text-carbon")}>{n.label}</Link>
                ))}
              </nav>
              <div className="ml-auto flex items-center gap-1">
                {profile.role !== "client" && <Link href="/" className="mr-2 rounded bg-lima/30 px-2 py-1 text-[10px] font-medium text-carbon">Vista de cliente · volver al estudio</Link>}
                <Notifications userId={profile.id} />
                <form action="/auth/signout" method="post" onSubmit={() => { try { localStorage.removeItem("eccola-signed-v1"); } catch {} }}><button className="rounded-lg p-2 text-carbon/50 hover:bg-carbon/5" title="Cerrar sesión"><LogOut className="h-4 w-4" /></button></form>
              </div>
            </div>
          </header>
          <main className="mx-auto max-w-6xl px-5 py-8">
            {!client ? (
              <div className="py-24 text-center">
                <p className="display text-3xl text-navy">Tu espacio está casi listo</p>
                <p className="mt-2 text-sm text-carbon/55">Aún no tienes una marca asignada. Escríbenos y la activamos.</p>
              </div>
            ) : children}
          </main>
          <footer className="mx-auto mt-10 flex max-w-6xl flex-wrap items-center gap-4 border-t border-line px-5 py-8 text-xs text-carbon/45">
            <span className="flex items-center gap-2">Un servicio de <Wordmark logoUrl={agencyLogoUrl} name={agency?.trade_name ?? "eccola"} className="text-base" /></span>
            <span className="ml-auto flex gap-3">
              {agency?.email && <a href={`mailto:${agency.email}`} className="flex items-center gap-1 hover:text-rosa"><Mail className="h-3.5 w-3.5" />{agency.email}</a>}
              {wa && <a href={wa} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-rosa"><MessageCircle className="h-3.5 w-3.5" />WhatsApp</a>}
            </span>
          </footer>
          <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-crema md:hidden">
            {NAV.map((n) => {
              const active = n.href === "/portal" ? path === n.href : path.startsWith(n.href);
              return <Link key={n.href} href={n.href} className={cn("flex flex-col items-center gap-0.5 py-2 text-[10px]", active ? "text-rosa" : "text-carbon/50")}><n.icon className="h-5 w-5" strokeWidth={1.6} />{n.label}</Link>;
            })}
          </nav>
        </div>
      </Ctx.Provider>
    </SessionContext.Provider>
  );
}


