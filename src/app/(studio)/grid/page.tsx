"use client";
import Link from "next/link";
import { Grid3x3 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData } from "@/lib/hooks";
import { Empty, PageHeader, PageLoader } from "@/components/ui";
import type { Client } from "@/lib/types";

export default function GridIndex() {
  const { data, loading } = useData(async () => must(await supabaseBrowser().from("clients").select("id,trade_name,accent_color").neq("status", "archived").order("trade_name")) as Client[], []);
  return (
    <div className="animate-in">
      <PageHeader eyebrow="Instagram" title="Grids">Elige una marca para planear su feed.</PageHeader>
      {loading ? <PageLoader /> : !data?.length ? <Empty icon={<Grid3x3 className="h-8 w-8" />} title="Sin clientes" /> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {data.map((c) => (
            <Link key={c.id} href={`/clients/${c.id}/grid`} className="flex items-center gap-3 rounded-xl border border-line bg-white/60 px-4 py-3.5 hover:border-rosa">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.accent_color ?? "#EB3772" }} /><span className="font-medium">{c.trade_name}</span>
              <Grid3x3 className="ml-auto h-4 w-4 text-carbon/25" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
