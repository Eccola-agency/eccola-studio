"use client";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ChevronRight, Download, FileText, Film, Folder, FolderPlus, Library, Search, Trash2, X, Layers, Plus } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData } from "@/lib/hooks";
import { Button, Empty, Field, Input, Modal, PageHeader, PageLoader, Select, Tabs, Textarea, Toggle, useConfirm } from "@/components/ui";
import { DropZone } from "@/components/ui/upload";
import { ASSET_CATEGORIES } from "@/lib/constants";
import { downloadUrl, isImage, isVideo, removeFiles, useSignedUrls } from "@/lib/storage";
import { cn, errMsg, fileSize, fmtDate } from "@/lib/utils";
import type { Asset, AssetFolder, Client, Collection } from "@/lib/types";

function guessCategory(f: File) {
  if (f.type.startsWith("video/")) return "video";
  if (f.type.startsWith("image/")) return "foto";
  if (f.type === "application/pdf") return "documento";
  return "otro";
}

async function imageSize(f: File): Promise<{ width: number; height: number } | null> {
  if (!f.type.startsWith("image/")) return null;
  return new Promise((res) => { const img = new Image(); img.onload = () => res({ width: img.naturalWidth, height: img.naturalHeight }); img.onerror = () => res(null); img.src = URL.createObjectURL(f); });
}

export function LibraryView({ clientId }: { clientId?: string }) {
  const [scope, setScope] = useState<string>(clientId ?? "all"); // all | agency | <clientId>
  const [folder, setFolder] = useState<AssetFolder | null>(null);
  const [collection, setCollection] = useState<Collection | null>(null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [uploadCat, setUploadCat] = useState("auto");
  const [detail, setDetail] = useState<Asset | null>(null);
  const [newFolder, setNewFolder] = useState(false);
  const [newCollection, setNewCollection] = useState(false);
  const { confirm, node } = useConfirm();
  const sb = supabaseBrowser();
  const targetClient = clientId ?? (scope !== "all" && scope !== "agency" ? scope : null);

  const { data, loading, reload } = useData(async () => {
    let a = sb.from("assets").select("*").order("created_at", { ascending: false }).limit(400);
    let f = sb.from("asset_folders").select("*").order("name");
    let c = sb.from("collections").select("*").order("name");
    if (scope === "agency") { a = a.is("client_id", null); f = f.is("client_id", null); c = c.is("client_id", null); }
    else if (scope !== "all") { a = a.eq("client_id", scope); f = f.eq("client_id", scope); c = c.eq("client_id", scope); }
    const [assets, folders, collections, clients, items] = await Promise.all([
      a, f, c,
      clientId ? Promise.resolve({ data: [] }) : sb.from("clients").select("id,trade_name").order("trade_name"),
      sb.from("collection_items").select("collection_id, asset_id"),
    ]);
    return {
      assets: must(assets) as Asset[], folders: (folders.data ?? []) as AssetFolder[], collections: (collections.data ?? []) as Collection[],
      clients: (clients.data ?? []) as Pick<Client, "id" | "trade_name">[], items: (items.data ?? []) as { collection_id: string; asset_id: string }[],
    };
  }, [scope]);

  const visible = useMemo(() => {
    if (!data) return [];
    let list = data.assets;
    if (collection) { const ids = new Set(data.items.filter((i) => i.collection_id === collection.id).map((i) => i.asset_id)); list = list.filter((a) => ids.has(a.id)); }
    else if (!q && !cat) list = list.filter((a) => (folder ? a.folder_id === folder.id : scope === "all" ? true : !a.folder_id));
    return list.filter((a) => (!cat || a.category === cat) && (!q || [a.name, a.description, ...a.tags].some((x) => x?.toLowerCase().includes(q.toLowerCase()))));
  }, [data, folder, collection, q, cat, scope]);
  const urls = useSignedUrls(visible.filter((a) => isImage(a.mime_type ?? a.storage_path)).map((a) => a.storage_path));
  const subfolders = (data?.folders ?? []).filter((f) => (folder ? f.parent_id === folder.id : !f.parent_id));

  async function onUploaded(r: { path: string; file: File }[]) {
    const rows = await Promise.all(r.map(async ({ path, file }) => {
      const dim = await imageSize(file);
      return {
        client_id: targetClient, folder_id: folder?.id ?? null, name: file.name, category: uploadCat === "auto" ? guessCategory(file) : uploadCat,
        storage_path: path, mime_type: file.type || null, size_bytes: file.size, width: dim?.width ?? null, height: dim?.height ?? null,
      };
    }));
    const { error } = await sb.from("assets").insert(rows);
    if (error) { await removeFiles(r.map((x) => x.path)).catch(() => {}); return toast.error(error.message); }
    toast.success(`${rows.length} archivo(s) subido(s)`);
    reload();
  }

  async function del(a: Asset) {
    if (!(await confirm(`¿Eliminar “${a.name}”?`, "Se borrará el archivo original del almacenamiento. Las publicaciones que lo usen perderán la imagen."))) return;
    try {
      await removeFiles([a.storage_path]);
      must(await sb.from("assets").delete().eq("id", a.id).select("id"));
      toast.success("Archivo eliminado"); setDetail(null); reload();
    } catch (e) { toast.error(errMsg(e)); }
  }

  const prefix = targetClient ? `clients/${targetClient}/library` : "agency/library";
  const canUpload = scope !== "all";

  return (
    <div className="animate-in">
      <PageHeader eyebrow="Recursos" title="Biblioteca" actions={canUpload && <>
        <Button size="sm" variant="ghost" onClick={() => setNewFolder(true)}><FolderPlus className="h-3.5 w-3.5" />Carpeta</Button>
        <Button size="sm" variant="ghost" onClick={() => setNewCollection(true)}><Layers className="h-3.5 w-3.5" />Colección</Button>
      </>}>
        Logos, fotos, videos, diseños y documentos con su archivo original.
      </PageHeader>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        {!clientId && data && (
          <Select value={scope} onChange={(e) => { setScope(e.target.value); setFolder(null); setCollection(null); }} className="h-9 w-auto text-xs">
            <option value="all">Todas las marcas</option><option value="agency">ECCOLA (interno)</option>
            {data.clients.map((c) => <option key={c.id} value={c.id}>{c.trade_name}</option>)}
          </Select>
        )}
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-carbon/35" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre, etiqueta o descripción" className="h-9 pl-8" />
        </div>
        <Tabs value={cat} onChange={setCat} items={[{ value: "", label: "Todo" }, ...["logo", "foto", "video", "diseno", "documento"].map((k) => ({ value: k, label: ASSET_CATEGORIES[k]! }))]} />
        <Select value={cat} onChange={(e) => setCat(e.target.value)} className="h-9 w-auto text-xs"><option value="">Más categorías</option>{Object.entries(ASSET_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
      </div>

      {data && data.collections.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <span className="eyebrow mr-1">Colecciones</span>
          {data.collections.map((c) => (
            <button key={c.id} onClick={() => { setCollection(collection?.id === c.id ? null : c); setFolder(null); }}
              className={cn("rounded-full border px-3 py-1 text-xs", collection?.id === c.id ? "border-navy bg-navy text-crema" : "border-line hover:border-navy/30")}>{c.name}</button>
          ))}
        </div>
      )}

      {(folder || collection) && (
        <div className="mb-4 flex items-center gap-1 text-sm text-carbon/55">
          <button className="hover:text-rosa" onClick={() => { setFolder(null); setCollection(null); }}>Biblioteca</button>
          {folder && <><ChevronRight className="h-3.5 w-3.5" /><span className="text-navy">{folder.name}</span></>}
          {collection && <><ChevronRight className="h-3.5 w-3.5" /><span className="text-navy">{collection.name}</span></>}
        </div>
      )}

      {canUpload && !collection && (
        <div className="mb-6 flex flex-wrap items-stretch gap-3">
          <DropZone prefix={prefix} multiple onUploaded={onUploaded} className="min-w-[260px] flex-1" />
          <div className="flex flex-col justify-center gap-1">
            <span className="label mb-0">Categoría al subir</span>
            <Select value={uploadCat} onChange={(e) => setUploadCat(e.target.value)} className="h-9 w-44 text-xs"><option value="auto">Automática</option>{Object.entries(ASSET_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          </div>
        </div>
      )}
      {!canUpload && <p className="mb-5 text-xs text-carbon/45">Elige una marca o “ECCOLA (interno)” para subir archivos.</p>}

      {loading || !data ? <PageLoader /> : (
        <>
          {!collection && !q && !cat && subfolders.length > 0 && (
            <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
              {subfolders.map((f) => (
                <button key={f.id} onClick={() => setFolder(f)} className="flex items-center gap-2 rounded-lg border border-line bg-white/50 px-3 py-2.5 text-left text-sm hover:border-navy/30">
                  <Folder className="h-4 w-4 text-navy/60" /><span className="truncate">{f.name}</span>
                </button>
              ))}
            </div>
          )}
          {visible.length === 0 ? <Empty icon={<Library className="h-8 w-8" />} title="Nada por aquí">Sube archivos arrastrándolos a la zona de carga.</Empty> : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
              {visible.map((a) => (
                <button key={a.id} onClick={() => setDetail(a)} className="group overflow-hidden rounded-xl border border-line bg-white/60 text-left transition hover:border-carbon/25">
                  <div className="flex aspect-square items-center justify-center bg-crema-deep">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {urls[a.storage_path] ? <img src={urls[a.storage_path]} alt={a.name} className={cn("h-full w-full", a.category === "logo" || /png|svg/.test(a.mime_type ?? "") ? "object-contain p-3" : "object-cover")} />
                      : isVideo(a.mime_type ?? a.storage_path) ? <Film className="h-7 w-7 text-carbon/30" strokeWidth={1.3} /> : <FileText className="h-7 w-7 text-carbon/30" strokeWidth={1.3} />}
                  </div>
                  <div className="p-2.5">
                    <p className="truncate text-xs font-medium">{a.name}</p>
                    <p className="text-[10px] text-carbon/40">{ASSET_CATEGORIES[a.category] ?? a.category} · {fileSize(a.size_bytes)}{a.client_visible ? " · visible al cliente" : ""}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      <AssetModal asset={detail} onClose={() => setDetail(null)} onDelete={del} onSaved={() => reload()} folders={data?.folders ?? []} collections={data?.collections ?? []} items={data?.items ?? []} />
      <NameModal open={newFolder} title="Nueva carpeta" onClose={() => setNewFolder(false)} onSubmit={async (name) => {
        must(await sb.from("asset_folders").insert({ name, client_id: targetClient, parent_id: folder?.id ?? null }).select("id"));
        reload();
      }} />
      <NameModal open={newCollection} title="Nueva colección" onClose={() => setNewCollection(false)} onSubmit={async (name) => {
        must(await sb.from("collections").insert({ name, client_id: targetClient }).select("id"));
        reload();
      }} />
      {node}
    </div>
  );
}

function NameModal({ open, title, onClose, onSubmit }: { open: boolean; title: string; onClose: () => void; onSubmit: (n: string) => Promise<void> }) {
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  return (
    <Modal open={open} onClose={onClose} size="sm" title={title} footer={<Button variant="primary" loading={loading} onClick={async () => {
      if (!name.trim()) return;
      setLoading(true);
      try { await onSubmit(name.trim()); setName(""); onClose(); } catch (e) { toast.error(errMsg(e)); } finally { setLoading(false); }
    }}>Crear</Button>}>
      <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre" />
    </Modal>
  );
}

function AssetModal({ asset, onClose, onDelete, onSaved, folders, collections, items }: {
  asset: Asset | null; onClose: () => void; onDelete: (a: Asset) => void; onSaved: () => void; folders: AssetFolder[]; collections: Collection[]; items: { collection_id: string; asset_id: string }[];
}) {
  const [a, setA] = useState<Asset | null>(asset);
  const [tags, setTags] = useState("");
  const [saving, setSaving] = useState(false);
  const urls = useSignedUrls([asset?.storage_path]);
  if (asset && a?.id !== asset.id) { setA(asset); setTags(asset.tags.join(", ")); }
  if (!asset || !a) return null;
  const url = urls[asset.storage_path];
  const inCols = new Set(items.filter((i) => i.asset_id === asset.id).map((i) => i.collection_id));
  const sameScope = (cid: string | null) => cid === asset.client_id;
  return (
    <Modal open onClose={onClose} title={a.name} size="lg" footer={<>
      <Button variant="danger" onClick={() => onDelete(asset)}><Trash2 className="h-3.5 w-3.5" />Eliminar</Button>
      <Button onClick={async () => window.open(await downloadUrl(asset.storage_path, asset.name), "_blank")}><Download className="h-3.5 w-3.5" />Descargar original</Button>
      <Button variant="primary" loading={saving} onClick={async () => {
        setSaving(true);
        const { error } = await supabaseBrowser().from("assets").update({ name: a.name, category: a.category, description: a.description, client_visible: a.client_visible, folder_id: a.folder_id, tags: tags.split(",").map((t) => t.trim()).filter(Boolean) }).eq("id", a.id);
        setSaving(false);
        if (error) return toast.error(error.message);
        toast.success("Guardado"); onSaved(); onClose();
      }}>Guardar</Button>
    </>}>
      <div className="grid gap-6 md:grid-cols-[1.2fr_1fr]">
        <div className="flex min-h-[240px] items-center justify-center overflow-hidden rounded-xl bg-crema-deep">
          {url && isImage(asset.mime_type ?? asset.storage_path) ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="" className="max-h-[60vh] w-full object-contain" />
          ) : url && isVideo(asset.mime_type ?? asset.storage_path) ? <video src={url} controls className="max-h-[60vh] w-full" /> : <FileText className="h-10 w-10 text-carbon/30" />}
        </div>
        <div className="space-y-3">
          <Field label="Nombre"><Input value={a.name} onChange={(e) => setA({ ...a, name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Categoría"><Select value={a.category} onChange={(e) => setA({ ...a, category: e.target.value })}>{Object.entries(ASSET_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="Carpeta"><Select value={a.folder_id ?? ""} onChange={(e) => setA({ ...a, folder_id: e.target.value || null })}><option value="">Raíz</option>{folders.filter((f) => sameScope(f.client_id)).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</Select></Field>
          </div>
          <Field label="Etiquetas" hint="Separadas por coma"><Input value={tags} onChange={(e) => setTags(e.target.value)} /></Field>
          <Field label="Descripción"><Textarea value={a.description ?? ""} onChange={(e) => setA({ ...a, description: e.target.value })} className="min-h-[60px]" /></Field>
          {asset.client_id && <Toggle checked={a.client_visible} onChange={(v) => setA({ ...a, client_visible: v })} label="Visible y descargable para el cliente" />}
          <p className="text-[11px] text-carbon/40">{asset.mime_type ?? "—"} · {fileSize(asset.size_bytes)}{asset.width ? ` · ${asset.width}×${asset.height}px` : ""} · {fmtDate(asset.created_at)}</p>
          {collections.filter((c) => sameScope(c.client_id)).length > 0 && (
            <div>
              <span className="label">Colecciones</span>
              <div className="flex flex-wrap gap-1.5">
                {collections.filter((c) => sameScope(c.client_id)).map((c) => {
                  const on = inCols.has(c.id);
                  return (
                    <button key={c.id} onClick={async () => {
                      const sb = supabaseBrowser();
                      const { error } = on ? await sb.from("collection_items").delete().eq("collection_id", c.id).eq("asset_id", asset.id) : await sb.from("collection_items").insert({ collection_id: c.id, asset_id: asset.id });
                      if (error) toast.error(error.message); else onSaved();
                    }} className={cn("flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs", on ? "border-navy bg-navy text-crema" : "border-line")}>
                      {on ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}{c.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
