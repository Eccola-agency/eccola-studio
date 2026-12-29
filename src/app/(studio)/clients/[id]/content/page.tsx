"use client";
import Link from "next/link";
import { Suspense, use, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Copy, FileSpreadsheet, FileStack, LayoutTemplate, Plus, Save, SlidersHorizontal } from "lucide-react";
import { SheetExportModal } from "@/components/months/SheetExport";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData } from "@/lib/hooks";
import { Button, PageLoader } from "@/components/ui";
import { PostBoard, type BoardPost } from "@/components/posts/PostBoard";
import { QuickPostModal } from "@/components/posts/QuickCreate";
import { DuplicateMonthModal, FromTemplateModal, MonthSettings, TemplateFromMonth } from "@/components/months/MonthTools";
import { MONTHS } from "@/lib/constants";
import type { ContentMonth, Profile } from "@/lib/types";
import { useEffect } from "react";
import { chronoSort } from "@/lib/feed";

function Parrilla({ id }: { id: string }) {
  const sp = useSearchParams();
  const router = useRouter();
  const now = new Date();
  const hasMonth = !!(sp.get("y") && sp.get("m"));
  const year = Number(sp.get("y")) || now.getFullYear();
  const mon = Number(sp.get("m")) || now.getMonth() + 1;
  // Sin mes en la URL: abrir la parrilla creada más recientemente
  const [resolving, setResolving] = useState(!hasMonth);
  useEffect(() => {
    if (hasMonth) { setResolving(false); return; }
    supabaseBrowser().from("content_months").select("year,month").eq("client_id", id).order("year", { ascending: false }).order("month", { ascending: false }).limit(1)
      .then(({ data: rows }: { data: { year: number; month: number }[] | null }) => {
        const last = rows?.[0];
        if (last) router.replace(`/clients/${id}/content?y=${last.year}&m=${last.month}`);
        else setResolving(false);
      });
  }, [hasMonth, id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [modal, setModal] = useState<null | "post" | "dup" | "tpl" | "fromTpl" | "sheet">(null);
  const [addDate, setAddDate] = useState<string | undefined>();
  const [showSettings, setShowSettings] = useState(false);

  const { data, setData, loading, reload } = useData(async () => {
    const sb = supabaseBrowser();
    const { data: month } = await sb.from("content_months").select("*").eq("client_id", id).eq("year", year).eq("month", mon).maybeSingle();
    const posts = month ? must(await sb.from("posts").select("*").eq("month_id", (month as ContentMonth).id).order("number", { nullsFirst: false })) as BoardPost[] : [];
    const team = must(await sb.from("profiles").select("*").in("role", ["admin", "collaborator"]).eq("is_active", true)) as Profile[];
    return { month: month as ContentMonth | null, posts, team };
  }, [id, year, mon]);

  // El número de publicación sigue el orden cronológico de la parrilla
  useEffect(() => {
    if (!data?.posts.length) return;
    const ordered = chronoSort(data.posts.filter((p) => p.status !== "archived"));
    const changes = ordered.map((p, i) => ({ id: p.id, number: i + 1 })).filter((c) => data.posts.find((p) => p.id === c.id)!.number !== c.number);
    if (!changes.length) return;
    const map = new Map(changes.map((c) => [c.id, c.number]));
    setData({ ...data, posts: data.posts.map((p) => (map.has(p.id) ? { ...p, number: map.get(p.id)! } : p)) });
    const sb = supabaseBrowser();
    Promise.all(changes.map((c) => sb.from("posts").update({ number: c.number }).eq("id", c.id))).catch(() => {});
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (y: number, m: number) => router.push(`/clients/${id}/content?y=${y}&m=${m}`);
  const prev = () => (mon === 1 ? go(year - 1, 12) : go(year, mon - 1));
  const next = () => (mon === 12 ? go(year + 1, 1) : go(year, mon + 1));

  async function createMonth() {
    const { error } = await supabaseBrowser().from("content_months").insert({ client_id: id, year, month: mon });
    if (error) return toast.error(error.message);
    reload();
  }

  return (
    <div className="animate-in">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">Parrilla mensual</p>
          <div className="flex items-center gap-2">
            <button onClick={prev} className="rounded-lg p-1.5 text-carbon/40 hover:bg-carbon/5 hover:text-navy" aria-label="Mes anterior"><ChevronLeft className="h-5 w-5" /></button>
            <h1 className="display min-w-[220px] text-center text-[2.1rem] leading-none text-navy">{MONTHS[mon - 1]} <span className="text-carbon/30">{year}</span></h1>
            <button onClick={next} className="rounded-lg p-1.5 text-carbon/40 hover:bg-carbon/5 hover:text-navy" aria-label="Mes siguiente"><ChevronRight className="h-5 w-5" /></button>
          </div>
          {data?.month?.title && <p className="mt-2 text-sm text-carbon/55">{data.month.title}</p>}
        </div>
        {data?.month && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" onClick={() => setShowSettings(!showSettings)}><SlidersHorizontal className="h-3.5 w-3.5" />Objetivos y pilares</Button>
            <Button size="sm" variant="ghost" onClick={() => setModal("dup")}><Copy className="h-3.5 w-3.5" />Duplicar mes</Button>
            <Button size="sm" variant="ghost" onClick={() => setModal("tpl")}><Save className="h-3.5 w-3.5" />Guardar plantilla</Button>
            <Button size="sm" variant="ghost" onClick={() => setModal("sheet")}><FileSpreadsheet className="h-3.5 w-3.5" />Google Sheets</Button>
            <Link href={`/clients/${id}/deliverables?month=${data.month.id}`}><Button size="sm"><FileStack className="h-3.5 w-3.5" />Entregable</Button></Link>
            <Button size="sm" variant="primary" onClick={() => { setAddDate(undefined); setModal("post"); }}><Plus className="h-3.5 w-3.5" />Publicación</Button>
          </div>
        )}
      </div>

      {resolving || loading || !data ? <PageLoader /> : !data.month ? (
        <div className="rounded-[var(--radius-xl)] border border-dashed border-line px-6 py-16 text-center">
          <p className="display text-2xl text-navy">Sin parrilla para {MONTHS[mon - 1]}</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-carbon/55">Empieza en blanco o parte de una plantilla. También puedes duplicar un mes anterior desde su parrilla.</p>
          <div className="mt-6 flex justify-center gap-2">
            <Button onClick={() => setModal("fromTpl")}><LayoutTemplate className="h-3.5 w-3.5" />Desde plantilla</Button>
            <Button variant="primary" onClick={createMonth}>Crear parrilla en blanco</Button>
          </div>
        </div>
      ) : (
        <>
          {showSettings && <div className="mb-6"><MonthSettings month={data.month} onChange={(m) => setData({ ...data, month: m })} /></div>}
          {!showSettings && data.month.pillars.length > 0 && (
            <div className="mb-5 flex flex-wrap items-center gap-3 text-xs text-carbon/55">
              {data.month.pillars.map((p) => <span key={p.name} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: p.color }} />{p.name} · {data.posts.filter((x) => x.pillar === p.name).length}</span>)}
            </div>
          )}
          <PostBoard posts={data.posts} setPosts={(fn) => setData({ ...data, posts: fn(data.posts) })} reload={reload} team={data.team}
            month={new Date(year, mon - 1, 1)} hrefFor={(p) => `/clients/${id}/posts/${p.id}`}
            onAdd={(d) => { setAddDate(d); setModal("post"); }} />
          <DuplicateMonthModal open={modal === "dup"} onClose={() => setModal(null)} month={data.month} onDone={go} />
          <SheetExportModal open={modal === "sheet"} onClose={() => setModal(null)} clientId={id} monthId={data.month.id} />
          <TemplateFromMonth open={modal === "tpl"} onClose={() => setModal(null)} month={data.month} posts={data.posts} />
        </>
      )}
      <QuickPostModal open={modal === "post"} onClose={() => setModal(null)} clientId={id} monthId={data?.month?.id} date={addDate ?? undefined} />
      <FromTemplateModal open={modal === "fromTpl"} onClose={() => setModal(null)} clientId={id} year={year} month={mon} onDone={reload} />
    </div>
  );
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <Suspense fallback={<PageLoader />}><Parrilla id={id} /></Suspense>;
}
