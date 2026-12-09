"use client";
import { useRef, useState, type ReactNode } from "react";
import { ImagePlus, Library, Loader2, Trash2, Upload } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useSignedUrls } from "@/lib/storage";
import { Modal } from "./index";
import type { Asset } from "@/lib/types";
import { toast } from "sonner";
import { uploadFile, useSignedUrl, isImage, isVideo } from "@/lib/storage";
import { cn, errMsg } from "@/lib/utils";

export function useUploader(prefix: string) {
  const [busy, setBusy] = useState(false);
  async function upload(files: FileList | File[] | null): Promise<{ path: string; file: File }[]> {
    if (!files || !files.length) return [];
    setBusy(true);
    const out: { path: string; file: File }[] = [];
    try {
      for (const f of Array.from(files)) out.push({ path: await uploadFile(prefix, f), file: f });
    } catch (e) { toast.error(errMsg(e)); }
    finally { setBusy(false); }
    return out;
  }
  return { busy, upload };
}

/** Zona de carga con arrastrar y soltar */
export function DropZone({ prefix, onUploaded, accept, multiple, children, className }: {
  prefix: string; onUploaded: (r: { path: string; file: File }[]) => void; accept?: string; multiple?: boolean; children?: ReactNode; className?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const { busy, upload } = useUploader(prefix);
  const handle = async (files: FileList | null) => { const r = await upload(files); if (r.length) onUploaded(r); };
  return (
    <div
      onClick={() => ref.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); handle(e.dataTransfer.files); }}
      className={cn("flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-line px-4 py-6 text-center text-xs text-carbon/50 transition hover:border-navy/30 hover:bg-white/60",
        over && "border-rosa bg-rosa/5", className)}
    >
      <input ref={ref} type="file" hidden accept={accept} multiple={multiple} onChange={(e) => { handle(e.target.files); e.target.value = ""; }} />
      {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : children ?? (<><Upload className="mb-2 h-5 w-5" />Arrastra archivos o haz clic para subir</>)}
    </div>
  );
}

/** Imagen única (logo, portada) con vista previa */
export function ImageSlot({ prefix, path, onChange, aspect = "aspect-square", label = "Subir imagen", accept = "image/*", className, fit = "cover" }: {
  prefix: string; path: string | null | undefined; onChange: (p: string | null) => void; aspect?: string; label?: string; accept?: string; className?: string; fit?: "cover" | "contain";
}) {
  const url = useSignedUrl(path);
  const ref = useRef<HTMLInputElement>(null);
  const { busy, upload } = useUploader(prefix);
  const [picker, setPicker] = useState(false);
  const libClient = prefix.match(/^clients\/([0-9a-f-]{36})\//)?.[1];
  return (
    <div className={cn("group relative overflow-hidden rounded-xl border border-line bg-crema-deep/60", aspect, className)}>
      {libClient && <AssetPicker open={picker} onClose={() => setPicker(false)} clientId={libClient} shareWithClient={prefix.includes("/posts/")} onPick={(p) => { setPicker(false); onChange(p); }} />}
      <input ref={ref} type="file" hidden accept={accept} onChange={async (e) => { const r = await upload(e.target.files); e.target.value = ""; if (r[0]) onChange(r[0].path); }} />
      {path && url ? (
        isVideo(path) ? <video src={url} className="h-full w-full object-cover" muted playsInline controls /> :
        isImage(path) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" className={cn("h-full w-full", fit === "cover" ? "object-cover" : "object-contain p-3")} />
        ) : <div className="flex h-full items-center justify-center p-3 text-center text-xs text-carbon/60">{path.split("/").pop()}</div>
      ) : (
        <>
          <button type="button" onClick={() => ref.current?.click()} className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-xs text-carbon/45 hover:text-navy">
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <><ImagePlus className="h-5 w-5" strokeWidth={1.5} />{label}</>}
          </button>
          {libClient && !busy && (
            <button type="button" onClick={() => setPicker(true)} title="Elegir de la biblioteca" className="absolute bottom-1.5 right-1.5 rounded-md bg-white/80 p-1 text-carbon/50 hover:text-navy"><Library className="h-3.5 w-3.5" /></button>
          )}
        </>
      )}
      {path && (
        <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-gradient-to-t from-navy/60 to-transparent p-2 opacity-0 transition group-hover:opacity-100">
          <button type="button" onClick={() => ref.current?.click()} className="rounded-md bg-white/90 px-2 py-1 text-[11px] font-medium text-navy">{busy ? "Subiendo…" : "Cambiar"}</button>
          <button type="button" onClick={() => onChange(null)} className="rounded-md bg-white/90 p-1 text-rosa" aria-label="Quitar"><Trash2 className="h-3.5 w-3.5" /></button>
        </div>
      )}
    </div>
  );
}

/** Reutilizar un archivo de la biblioteca */
export function AssetPicker({ open, onClose, clientId, onPick, shareWithClient }: { open: boolean; onClose: () => void; clientId: string; onPick: (path: string) => void; shareWithClient?: boolean }) {
  const [list, setList] = useState<Asset[] | null>(null);
  const [q, setQ] = useState("");
  if (open && list === null) {
    supabaseBrowser().from("assets").select("*").eq("client_id", clientId).like("mime_type", "image/%").order("created_at", { ascending: false }).limit(120)
      .then(({ data }: { data: Asset[] | null }) => setList(data ?? []));
  }
  const filtered = (list ?? []).filter((a) => !q || a.name.toLowerCase().includes(q.toLowerCase()) || a.tags.some((t) => t.toLowerCase().includes(q.toLowerCase())));
  const urls = useSignedUrls(open ? filtered.map((a) => a.storage_path) : []);
  return (
    <Modal open={open} onClose={onClose} title="Elegir de la biblioteca" size="lg">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar" className="input mb-4" />
      {list === null ? <Loader2 className="h-5 w-5 animate-spin" /> : filtered.length === 0 ? <p className="text-sm text-carbon/50">No hay imágenes en la biblioteca de esta marca.</p> : (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {filtered.map((a) => (
            <button key={a.id} type="button" className="aspect-square overflow-hidden rounded-lg bg-crema-deep ring-rosa hover:ring-2" onClick={async () => {
              if (shareWithClient && !a.client_visible) await supabaseBrowser().from("assets").update({ client_visible: true }).eq("id", a.id);
              onPick(a.storage_path);
            }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {urls[a.storage_path] && <img src={urls[a.storage_path]} alt={a.name} className="h-full w-full object-cover" />}
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
