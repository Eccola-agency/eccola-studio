"use client";
import { Download, FileText } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData } from "@/lib/hooks";
import { usePortal } from "@/components/portal/PortalShell";
import { Empty, PageLoader } from "@/components/ui";
import { ASSET_CATEGORIES } from "@/lib/constants";
import { downloadUrl, isImage, useSignedUrls } from "@/lib/storage";
import { fileSize } from "@/lib/utils";
import type { Asset } from "@/lib/types";

export default function PortalFiles() {
  const { client } = usePortal();
  const { data, loading } = useData(async () => client ? must(await supabaseBrowser().from("assets").select("*").eq("client_id", client.id).order("created_at", { ascending: false })) as Asset[] : [], [client?.id]);
  const urls = useSignedUrls((data ?? []).filter((a) => isImage(a.mime_type)).map((a) => a.storage_path));
  return (
    <div className="animate-in">
      <h1 className="display mb-2 text-3xl text-navy">Archivos</h1>
      <p className="mb-8 text-sm text-carbon/55">Diseños, fotos y documentos que compartimos contigo.</p>
      {loading ? <PageLoader /> : !data?.length ? <Empty title="Sin archivos compartidos" /> : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {data.map((a) => (
            <button key={a.id} onClick={async () => window.open(await downloadUrl(a.storage_path, a.name), "_blank")} className="group overflow-hidden rounded-xl border border-line bg-white text-left">
              <div className="relative flex aspect-square items-center justify-center bg-crema-deep">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {urls[a.storage_path] ? <img src={urls[a.storage_path]} alt="" className="h-full w-full object-cover" /> : <FileText className="h-7 w-7 text-carbon/30" />}
                <span className="absolute right-2 top-2 rounded-full bg-white/90 p-1.5 opacity-0 transition group-hover:opacity-100"><Download className="h-3.5 w-3.5" /></span>
              </div>
              <div className="p-2.5"><p className="truncate text-xs font-medium">{a.name}</p><p className="text-[10px] text-carbon/40">{ASSET_CATEGORIES[a.category]} · {fileSize(a.size_bytes)}</p></div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
