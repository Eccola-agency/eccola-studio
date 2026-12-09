"use client";
import { useState } from "react";
import { addMonths, endOfMonth, format, startOfMonth, subMonths } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData } from "@/lib/hooks";
import { usePortal } from "@/components/portal/PortalShell";
import { PageLoader } from "@/components/ui";
import { PostCalendar, monthLabel } from "@/components/posts/PostCalendar";
import type { Post } from "@/lib/types";

export default function PortalCalendar() {
  const { client } = usePortal();
  const [anchor, setAnchor] = useState(() => startOfMonth(new Date()));
  const { data, loading } = useData(async () => client ? must(await supabaseBrowser().from("posts").select("*").eq("client_id", client.id)
    .gte("scheduled_date", format(subMonths(anchor, 0), "yyyy-MM-01")).lte("scheduled_date", format(endOfMonth(anchor), "yyyy-MM-dd"))) as Post[] : [], [client?.id, anchor]);
  return (
    <div className="animate-in">
      <div className="mb-6 flex items-center gap-2">
        <button onClick={() => setAnchor(subMonths(anchor, 1))} className="rounded-lg p-1.5 text-carbon/40 hover:bg-carbon/5"><ChevronLeft className="h-5 w-5" /></button>
        <h1 className="display min-w-[220px] text-center text-3xl text-navy">{monthLabel(anchor)}</h1>
        <button onClick={() => setAnchor(addMonths(anchor, 1))} className="rounded-lg p-1.5 text-carbon/40 hover:bg-carbon/5"><ChevronRight className="h-5 w-5" /></button>
      </div>
      {loading ? <PageLoader /> : <PostCalendar month={anchor} posts={data ?? []} hrefFor={(p) => `/portal/posts/${p.id}`} />}
      <p className="mt-4 text-xs text-carbon/45">Solo se muestran piezas enviadas a tu revisión, aprobadas, programadas o publicadas.</p>
    </div>
  );
}
