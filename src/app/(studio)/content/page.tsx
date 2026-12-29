"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { addMonths, endOfMonth, format, startOfMonth, subMonths } from "date-fns";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData } from "@/lib/hooks";
import { Button, PageLoader, Toggle } from "@/components/ui";
import { PostBoard, type BoardPost } from "@/components/posts/PostBoard";
import { QuickPostModal } from "@/components/posts/QuickCreate";
import { monthLabel } from "@/components/posts/PostCalendar";
import type { PostStatus, Profile } from "@/lib/types";

function Content() {
  const sp = useSearchParams();
  const initialStatus = sp.get("status")?.split(",") as PostStatus[] | undefined;
  const [anchor, setAnchor] = useState(() => startOfMonth(new Date()));
  const [allDates, setAllDates] = useState(!!initialStatus);
  const [add, setAdd] = useState<string | null | undefined>(undefined);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    supabaseBrowser().from("content_months").select("year,month").order("year", { ascending: false }).order("month", { ascending: false }).limit(1)
      .then(({ data: rows }: { data: { year: number; month: number }[] | null }) => {
        if (rows?.[0]) setAnchor(new Date(rows[0].year, rows[0].month - 1, 1));
        setReady(true);
      });
  }, []);
  const { data, setData, loading, reload } = useData(async () => {
    const sb = supabaseBrowser();
    let q = sb.from("posts").select("*, clients(trade_name,accent_color)").neq("status", "archived").order("scheduled_date", { nullsFirst: false }).limit(500);
    if (!allDates) q = q.gte("scheduled_date", format(anchor, "yyyy-MM-dd")).lte("scheduled_date", format(endOfMonth(anchor), "yyyy-MM-dd"));
    const [posts, team] = await Promise.all([q, sb.from("profiles").select("*").in("role", ["admin", "collaborator"])]);
    return { posts: must(posts) as BoardPost[], team: (team.data ?? []) as Profile[] };
  }, [anchor, allDates]);

  return (
    <div className="animate-in">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">Contenido de todas las marcas</p>
          {allDates ? <h1 className="display text-[2.1rem] leading-none text-navy">Todo el contenido</h1> : (
            <div className="flex items-center gap-2">
              <button onClick={() => setAnchor(subMonths(anchor, 1))} className="rounded-lg p-1.5 text-carbon/40 hover:bg-carbon/5"><ChevronLeft className="h-5 w-5" /></button>
              <h1 className="display min-w-[240px] text-center text-[2.1rem] leading-none text-navy">{monthLabel(anchor)}</h1>
              <button onClick={() => setAnchor(addMonths(anchor, 1))} className="rounded-lg p-1.5 text-carbon/40 hover:bg-carbon/5"><ChevronRight className="h-5 w-5" /></button>
            </div>
          )}
        </div>
        <div className="flex items-center gap-3">
          <Toggle checked={allDates} onChange={setAllDates} label="Todas las fechas" />
          <Button variant="primary" onClick={() => setAdd(null)}><Plus className="h-3.5 w-3.5" />Publicación</Button>
        </div>
      </div>
      {!ready || loading || !data ? <PageLoader /> : (
        <PostBoard posts={data.posts} setPosts={(fn) => setData({ ...data, posts: fn(data.posts) })} reload={reload} team={data.team} showClient
          month={anchor} hrefFor={(p) => `/clients/${p.client_id}/posts/${p.id}`} initialStatus={initialStatus} allowReorder={false} onAdd={(d) => setAdd(d ?? null)} />
      )}
      <QuickPostModal open={add !== undefined} onClose={() => setAdd(undefined)} date={add ?? undefined} />
    </div>
  );
}
export default function Page() { return <Suspense fallback={<PageLoader />}><Content /></Suspense>; }
