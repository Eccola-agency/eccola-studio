"use client";
import { useState } from "react";
import { CheckCircle2, History as HistoryIcon, MessageSquareWarning } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData } from "@/lib/hooks";
import { Button, Modal, Spinner } from "@/components/ui";
import { RichText } from "@/components/ui/RichText";
import { FORMATS } from "@/lib/constants";
import { fmtDate } from "@/lib/utils";
import type { Approval, PostVersion } from "@/lib/types";

export function VersionHistory({ postId, refreshKey, onRestore, clientView }: { postId: string; refreshKey?: unknown; onRestore?: (v: PostVersion) => void; clientView?: boolean }) {
  const [open, setOpen] = useState<PostVersion | null>(null);
  const { data, loading } = useData(async () => {
    const sb = supabaseBrowser();
    const [v, a] = await Promise.all([
      sb.from("post_versions").select("*").eq("post_id", postId).order("version", { ascending: false }),
      sb.from("approvals").select("*, profiles:user_id(full_name,email)").eq("post_id", postId).order("created_at", { ascending: false }),
    ]);
    return { versions: must(v) as PostVersion[], approvals: must(a) as Approval[] };
  }, [postId, refreshKey]);

  if (loading || !data) return <Spinner />;
  if (!data.versions.length && !data.approvals.length) return <p className="text-sm text-carbon/40">Se crea una versión cada vez que el contenido se envía a aprobación.</p>;

  const events = [
    ...data.versions.map((v) => ({ t: v.created_at, kind: "v" as const, v })),
    ...data.approvals.map((a) => ({ t: a.created_at, kind: "a" as const, a })),
  ].sort((x, y) => y.t.localeCompare(x.t));

  return (
    <>
      <ul className="space-y-3 border-l border-line pl-4">
        {events.map((e) => e.kind === "v" ? (
          <li key={e.v.id} className="relative text-sm">
            <HistoryIcon className="absolute -left-[23px] top-0.5 h-3.5 w-3.5 bg-crema text-navy" />
            <button onClick={() => setOpen(e.v)} className="text-left hover:text-rosa">Versión {e.v.version} enviada a aprobación</button>
            <span className="block text-[11px] text-carbon/40">{fmtDate(e.v.created_at, "d MMM yyyy, HH:mm")}</span>
          </li>
        ) : (
          <li key={e.a.id} className="relative text-sm">
            {e.a.decision === "approved"
              ? <CheckCircle2 className="absolute -left-[23px] top-0.5 h-3.5 w-3.5 bg-crema text-lima-deep" />
              : <MessageSquareWarning className="absolute -left-[23px] top-0.5 h-3.5 w-3.5 bg-crema text-rosa" />}
            <span className={e.a.decision === "approved" ? "font-medium text-carbon" : "font-medium text-rosa"}>
              {e.a.decision === "approved" ? `Aprobada v${e.a.version}` : `Cambios solicitados en v${e.a.version}`}
            </span>
            <span className="block text-[11px] text-carbon/40">{e.a.profiles?.full_name ?? e.a.profiles?.email} · {fmtDate(e.a.created_at, "d MMM yyyy, HH:mm")}</span>
            {e.a.comment && <p className="mt-1 text-xs text-carbon/70">“{e.a.comment}”</p>}
          </li>
        ))}
      </ul>
      <Modal open={!!open} onClose={() => setOpen(null)} title={`Versión ${open?.version}`} size="lg"
        footer={onRestore && open && <Button onClick={() => { onRestore(open); setOpen(null); }}>Restaurar este contenido</Button>}>
        {open && <VersionView v={open} clientView={clientView} />}
      </Modal>
    </>
  );
}

export function VersionView({ v, clientView }: { v: PostVersion; clientView?: boolean }) {
  const s = v.snapshot;
  const row = (label: string, val: React.ReactNode) => val ? <div className="border-b border-line py-3"><p className="eyebrow mb-1">{label}</p><div className="text-sm">{val}</div></div> : null;
  return (
    <div>
      <p className="mb-2 text-xs text-carbon/45">{fmtDate(v.created_at, "d MMM yyyy, HH:mm")} · {s.format ? FORMATS[s.format] : ""}</p>
      {!clientView && row("Concepto", s.concept)}
      {row("Hook", s.hook)}
      {!clientView && row("Copy in", s.copy_in && <p className="whitespace-pre-line">{s.copy_in}</p>)}
      {row("Copy out", s.copy_out && <RichText readOnly value={s.copy_out} />)}
      {row("CTA", s.cta)}
      {row("Hashtags", s.hashtags)}
      {row("Guion", s.script && <RichText readOnly value={s.script} />)}
      {!clientView && s.slides && s.slides.length > 0 && row("Slides", <ol className="list-decimal pl-5">{s.slides.map((x) => <li key={x.id}>{x.text}</li>)}</ol>)}
    </div>
  );
}
