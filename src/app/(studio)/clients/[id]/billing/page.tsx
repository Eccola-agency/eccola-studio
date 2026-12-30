"use client";
import { use, useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, CalendarPlus, Package as PackageIcon, Pencil, Plus, Trash2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData, useSession } from "@/lib/hooks";
import { Button, Empty, Field, Input, Modal, PageHeader, PageLoader, Select, Textarea, useConfirm } from "@/components/ui";
import { FREQUENCY, MONTHS, PAYMENT_CONCEPT, PAYMENT_STATUS } from "@/lib/constants";
import { cn, effectiveStatus, errMsg, fmtDate, money } from "@/lib/utils";
import type { Client, Package, PackageChange, Payment } from "@/lib/types";
import { ensureNextPayment, nextPending } from "@/lib/billing";

export default function BillingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { profile } = useSession();
  const isAdmin = profile.role === "admin";
  const [change, setChange] = useState(false);
  const [edit, setEdit] = useState<Partial<Payment> | null>(null);
  const [editFrom, setEditFrom] = useState<string | undefined>(undefined);
  const [gen, setGen] = useState(false);
  const { confirm, node } = useConfirm();
  const sb = supabaseBrowser();

  const { data, loading, reload } = useData(async () => {
    const [c, pk, ch, pay] = await Promise.all([
      sb.from("clients").select("*").eq("id", id).single(),
      sb.from("packages").select("*").order("position"),
      sb.from("package_changes").select("*").eq("client_id", id).order("created_at", { ascending: false }).limit(20),
      sb.from("payments").select("*").eq("client_id", id).order("due_date", { ascending: false, nullsFirst: false }),
    ]);
    return { client: must(c) as Client, packages: (pk.data ?? []) as Package[], changes: (ch.data ?? []) as PackageChange[], payments: (pay.data ?? []) as Payment[] };
  }, [id]);

  if (loading || !data) return <PageLoader />;
  const pkg = data.packages.find((p) => p.id === data.client.package_id) ?? null;
  const price = data.client.package_price ?? pkg?.price ?? null;
  const discount = pkg?.price && data.client.package_price != null && data.client.package_price < pkg.price ? Math.round((1 - data.client.package_price / pkg.price) * 100) : 0;
  const name = (pid: string | null) => data.packages.find((p) => p.id === pid)?.name ?? "Sin paquete";
  const totals = data.payments.reduce((acc, p) => { const s = effectiveStatus(p); if (s !== "cancelled") acc[s] = (acc[s] ?? 0) + Number(p.amount); return acc; }, {} as Record<string, number>);

  const next = nextPending(data.payments);

  async function setStatus(p: Payment, status: string) {
    if (status === "paid") { setEditFrom(p.status); setEdit({ ...p, status: "paid", paid_at: p.paid_at ?? new Date().toISOString().slice(0, 10) }); return; }
    const { error } = await sb.from("payments").update({ status, paid_at: status === "paid" ? (p.paid_at ?? new Date().toISOString().slice(0, 10)) : null }).eq("id", p.id);
    if (error) return toast.error(error.message);
    reload();
  }

  return (
    <div className="animate-in">
      <PageHeader eyebrow="Administración" title="Paquete y pagos">Lo que contrató el cliente y su resumen de inversión. El cliente ve su paquete y sus pagos en el portal.</PageHeader>

      <div className="grid gap-10 xl:grid-cols-[380px_1fr]">
        <aside className="space-y-8">
          <section className="rounded-[var(--radius-xl)] border border-line bg-white/60 p-6">
            <p className="eyebrow mb-2">Paquete actual</p>
            {pkg ? (
              <>
                <p className="display text-3xl text-navy">{pkg.name}</p>
                <p className="mt-1 text-sm text-carbon/60">{pkg.summary}</p>
                <div className="mt-5 space-y-1.5 text-sm">
                  <p><span className="text-carbon/50">Inversión:</span> <b>{money(price)}</b> / mes{discount > 0 && <span className="ml-2 rounded bg-lima/40 px-1.5 py-0.5 text-[11px]">{discount}% de descuento</span>}</p>
                  {discount > 0 && <p className="text-xs text-carbon/45">Precio de lista: {money(pkg.price)}</p>}
                  <p><span className="text-carbon/50">Pagos:</span> {FREQUENCY[data.client.payment_frequency]}{data.client.payment_frequency === "biweekly" && price ? ` (${money(price / 2)} c/u)` : ""}</p>
                  {data.client.package_since && <p><span className="text-carbon/50">Desde:</span> {fmtDate(data.client.package_since)}</p>}
                </div>
                {pkg.description && <ul className="mt-5 space-y-1 border-t border-line pt-4 text-xs text-carbon/65">{pkg.description.split("\n").map((l) => <li key={l}>· {l}</li>)}</ul>}
              </>
            ) : <p className="text-sm text-carbon/50">Este cliente aún no tiene paquete asignado.</p>}
            {isAdmin && <Button variant="primary" className="mt-6 w-full" onClick={() => setChange(true)}><PackageIcon className="h-3.5 w-3.5" />{pkg ? "Subir o bajar de paquete" : "Asignar paquete"}</Button>}
          </section>

          {data.changes.length > 0 && (
            <section>
              <h2 className="display mb-3 text-lg text-navy">Historial de paquetes</h2>
              <ul className="space-y-2.5 border-l border-line pl-4 text-sm">
                {data.changes.map((c) => {
                  const from = data.packages.find((p) => p.id === c.from_package), to = data.packages.find((p) => p.id === c.to_package);
                  const up = from && to ? (to.price ?? 0) > (from.price ?? 0) : null;
                  return (
                    <li key={c.id} className="relative">
                      <span className="absolute -left-[21px] top-1 flex h-3 w-3 items-center justify-center rounded-full bg-crema">
                        {up === true ? <ArrowUp className="h-3 w-3 text-lima-deep" /> : up === false ? <ArrowDown className="h-3 w-3 text-rosa" /> : <span className="h-1.5 w-1.5 rounded-full bg-navy" />}
                      </span>
                      {c.from_package ? <>{name(c.from_package)} → <b>{name(c.to_package)}</b></> : <>Asignado <b>{name(c.to_package)}</b></>}
                      {c.price != null && <span className="text-carbon/50"> · {money(c.price)}</span>}
                      <span className="block text-[11px] text-carbon/40">{fmtDate(c.effective_date)}{c.note ? ` · ${c.note}` : ""}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </aside>

        <section>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <h2 className="display text-xl text-navy">Resumen de inversión</h2>
            {isAdmin && (
              <div className="flex gap-2">
                <Button size="sm" onClick={() => setGen(true)} disabled={!pkg}><CalendarPlus className="h-3.5 w-3.5" />Generar pagos del mes</Button>
                <Button size="sm" variant="primary" onClick={() => { setEditFrom(undefined); setEdit({ concept: "ads", status: "pending" }); }}><Plus className="h-3.5 w-3.5" />Pago</Button>
              </div>
            )}
          </div>
          {next && (
            <p className="mb-3 rounded-lg bg-crema-deep/60 px-3 py-2 text-sm">
              Próximo pago: <b>{fmtDate(next.due_date)}</b> · {money(Number(next.amount))} · {PAYMENT_CONCEPT[next.concept]}
              {effectiveStatus(next) === "overdue" && <span className="ml-2 text-rosa">vencido</span>}
            </p>
          )}
          <div className="mb-5 grid grid-cols-3 gap-3">
            {[["paid", "Pagado"], ["pending", "Pendiente"], ["overdue", "Vencido"]].map(([k, l]) => (
              <div key={k} className="rounded-xl border border-line bg-white/50 p-4"><p className={cn("display text-2xl", k === "overdue" && totals[k!] ? "text-rosa" : "text-navy")}>{money(totals[k!] ?? 0)}</p><p className="text-xs text-carbon/50">{l}</p></div>
            ))}
          </div>
          {data.payments.length === 0 ? (
            <Empty title="Sin pagos registrados" action={isAdmin && pkg && <Button variant="primary" onClick={() => setGen(true)}>Generar pagos del mes</Button>}>
              Registra los pagos del paquete (mensuales o quincenales) y de la pauta.
            </Empty>
          ) : (
            <div className="overflow-x-auto rounded-[var(--radius-xl)] border border-line">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-crema-deep/50 text-[10px] uppercase tracking-wider text-carbon/45">
                  <tr><th className="px-3 py-2.5 font-medium">Concepto</th><th className="font-medium">Detalle</th><th className="font-medium">Fecha límite</th><th className="font-medium">Fecha de pago</th><th className="font-medium">Monto</th><th className="font-medium">Estado</th><th /></tr>
                </thead>
                <tbody>
                  {data.payments.map((p) => {
                    const st = effectiveStatus(p);
                    return (
                      <tr key={p.id} className="border-t border-line/70">
                        <td className="px-3 py-2.5 font-medium">{PAYMENT_CONCEPT[p.concept]}</td>
                        <td className="pr-3 text-xs text-carbon/60">{p.description ?? "—"}{p.method && st === "paid" ? <span className="block text-carbon/40">{p.method}</span> : null}</td>
                        <td className="whitespace-nowrap pr-3 text-xs text-carbon/60">{fmtDate(p.due_date)}</td>
                        <td className="whitespace-nowrap pr-3 text-xs">{p.paid_at && st === "paid" ? fmtDate(p.paid_at) : <span className="text-carbon/30">—</span>}</td>
                        <td className="whitespace-nowrap pr-3">{money(Number(p.amount))}</td>
                        <td className="pr-3">
                          {isAdmin ? (
                            <select value={p.status} onChange={(e) => setStatus(p, e.target.value)} className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium outline-none", PAYMENT_STATUS[st]!.cls)}>
                              {Object.entries(PAYMENT_STATUS).map(([k, v]) => <option key={k} value={k} className="bg-white text-carbon">{v.label}</option>)}
                            </select>
                          ) : <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", PAYMENT_STATUS[st]!.cls)}>{PAYMENT_STATUS[st]!.label}</span>}
                          {st === "overdue" && p.status === "pending" && <span className="ml-1 text-[10px] text-rosa">(fecha pasada)</span>}
                        </td>
                        <td className="whitespace-nowrap pr-2 text-right">
                          {isAdmin && <>
                            <Button size="icon" variant="ghost" onClick={() => { setEditFrom(undefined); setEdit(p); }} aria-label="Editar"><Pencil className="h-3.5 w-3.5" /></Button>
                            <Button size="icon" variant="ghost" aria-label="Eliminar" onClick={async () => { if (await confirm("¿Eliminar este pago?")) { await sb.from("payments").delete().eq("id", p.id); reload(); } }}><Trash2 className="h-3.5 w-3.5" /></Button>
                          </>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <ChangePackageModal open={change} onClose={() => setChange(false)} client={data.client} packages={data.packages} onDone={reload} />
      <PaymentModal payment={edit} origStatus={editFrom} onClose={() => { setEdit(null); setEditFrom(undefined); }} clientId={id} onDone={reload} />
      <GenerateModal open={gen} onClose={() => setGen(false)} client={data.client} pkg={pkg} price={price} onDone={reload} />
      {node}
    </div>
  );
}

function ChangePackageModal({ open, onClose, client, packages, onDone }: { open: boolean; onClose: () => void; client: Client; packages: Package[]; onDone: () => void }) {
  const current = packages.find((p) => p.id === client.package_id);
  const [f, setF] = useState({ package_id: "", price: "", frequency: client.payment_frequency, since: new Date().toISOString().slice(0, 10), note: "" });
  const [loading, setLoading] = useState(false);
  const [lastOpen, setLastOpen] = useState(false);
  if (open && !lastOpen) { setLastOpen(true); setF({ package_id: client.package_id ?? "", price: String(client.package_price ?? current?.price ?? ""), frequency: client.payment_frequency, since: new Date().toISOString().slice(0, 10), note: "" }); }
  if (!open && lastOpen) setLastOpen(false);
  const sel = packages.find((p) => p.id === f.package_id);
  return (
    <Modal open={open} onClose={onClose} title={current ? "Subir o bajar de paquete" : "Asignar paquete"} footer={<>
      <Button variant="ghost" onClick={onClose}>Cancelar</Button>
      <Button variant="primary" loading={loading} disabled={!f.package_id} onClick={async () => {
        setLoading(true);
        try {
          const sb = supabaseBrowser();
          must(await sb.from("clients").update({ package_id: f.package_id, package_price: f.price === "" ? null : Number(f.price), payment_frequency: f.frequency, package_since: f.since }).eq("id", client.id).select("id").single());
          if (f.note.trim()) {
            const { data } = await sb.from("package_changes").select("id").eq("client_id", client.id).order("created_at", { ascending: false }).limit(1);
            if (data?.[0]) await sb.from("package_changes").update({ note: f.note.trim() }).eq("id", (data[0] as { id: string }).id);
          }
          toast.success("Paquete actualizado"); onClose(); onDone();
        } catch (e) { toast.error(errMsg(e)); } finally { setLoading(false); }
      }}>Guardar</Button>
    </>}>
      <div className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2">
          {packages.filter((p) => p.active || p.id === client.package_id).map((p) => {
            const dir = current && p.id !== current.id ? ((p.price ?? 0) > (current.price ?? 0) ? "up" : "down") : null;
            return (
              <button key={p.id} type="button" onClick={() => setF({ ...f, package_id: p.id, price: p.id === client.package_id ? String(client.package_price ?? p.price ?? "") : String(p.price ?? "") })}
                className={cn("rounded-xl border p-3 text-left transition", f.package_id === p.id ? "border-navy bg-white" : "border-line hover:border-carbon/25")}>
                <span className="flex items-center justify-between"><span className="font-medium">{p.name}</span>
                  {p.id === client.package_id ? <span className="text-[10px] text-carbon/45">actual</span> : dir === "up" ? <ArrowUp className="h-3.5 w-3.5 text-lima-deep" /> : dir === "down" ? <ArrowDown className="h-3.5 w-3.5 text-rosa" /> : null}</span>
                <span className="block text-xs text-carbon/55">{p.summary}</span>
                <span className="mt-1 block text-xs font-medium">{money(p.price)} / mes</span>
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Inversión acordada (MXN/mes)" hint={sel?.price && f.price && Number(f.price) < sel.price ? `${Math.round((1 - Number(f.price) / sel.price) * 100)}% de descuento sobre ${money(sel.price)}` : "Precio de lista si lo dejas igual"}>
            <Input type="number" min={0} step="0.01" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
          </Field>
          <Field label="Frecuencia de pago"><Select value={f.frequency} onChange={(e) => setF({ ...f, frequency: e.target.value as Client["payment_frequency"] })}><option value="monthly">Mensual</option><option value="biweekly">Quincenal</option></Select></Field>
        </div>
        <Field label="A partir de"><Input type="date" value={f.since} onChange={(e) => setF({ ...f, since: e.target.value })} /></Field>
        <Field label="Nota (opcional)"><Textarea value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} className="min-h-[56px]" placeholder="Ej. el cliente pidió más reels por temporada" /></Field>
      </div>
    </Modal>
  );
}

function PaymentModal({ payment, origStatus, onClose, clientId, onDone }: { payment: Partial<Payment> | null; origStatus?: string; onClose: () => void; clientId: string; onDone: () => void }) {
  const [f, setF] = useState<Partial<Payment>>({});
  const [key, setKey] = useState<string | null>(null);
  const k = payment ? payment.id ?? "new" : null;
  if (k !== key) { setKey(k); if (payment) setF({ due_date: new Date().toISOString().slice(0, 10), ...payment }); }
  const [loading, setLoading] = useState(false);
  if (!payment) return null;
  return (
    <Modal open onClose={onClose} size="sm" title={f.id ? "Editar pago" : "Registrar pago"} footer={<>
      <Button variant="ghost" onClick={onClose}>Cancelar</Button>
      <Button variant="primary" loading={loading} onClick={async () => {
        if (!f.amount && f.amount !== 0) return toast.error("Escribe el monto");
        setLoading(true);
        const row = { client_id: clientId, concept: f.concept ?? "package", description: f.description || null, due_date: f.due_date || null, amount: Number(f.amount), status: f.status ?? "pending", paid_at: f.status === "paid" ? f.paid_at || new Date().toISOString().slice(0, 10) : null, method: f.method || null };
        const sb = supabaseBrowser();
        const { error } = f.id ? await sb.from("payments").update(row).eq("id", f.id) : await sb.from("payments").insert(row);
        setLoading(false);
        if (error) return toast.error(error.message);
        const was = origStatus ?? payment.status;
        let msg = "Pago guardado";
        if (row.status === "paid" && was !== "paid") {
          const due = await ensureNextPayment(sb, clientId, row);
          if (due) msg = `Pago registrado. Siguiente pago pendiente: ${fmtDate(due)}`;
        }
        toast.success(msg); onClose(); onDone();
      }}>Guardar</Button>
    </>}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Concepto"><Select value={f.concept} onChange={(e) => setF({ ...f, concept: e.target.value as Payment["concept"] })}>{Object.entries(PAYMENT_CONCEPT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          <Field label="Monto (MXN)"><Input type="number" min={0} step="0.01" value={f.amount ?? ""} onChange={(e) => setF({ ...f, amount: e.target.value === "" ? undefined : Number(e.target.value) })} /></Field>
        </div>
        <Field label="Detalle"><Input value={f.description ?? ""} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Ej. Pauta Meta · Enero 2027" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fecha límite"><Input type="date" value={f.due_date ?? ""} onChange={(e) => setF({ ...f, due_date: e.target.value })} /></Field>
          <Field label="Estado"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as Payment["status"] })}>{Object.entries(PAYMENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
        </div>
        {f.status === "paid" && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Fecha de pago" hint="Día en que se realizó"><Input type="date" value={f.paid_at ?? ""} onChange={(e) => setF({ ...f, paid_at: e.target.value })} /></Field>
            <Field label="Método"><Input value={f.method ?? ""} onChange={(e) => setF({ ...f, method: e.target.value })} placeholder="Transferencia…" /></Field>
          </div>
        )}
      </div>
    </Modal>
  );
}

function GenerateModal({ open, onClose, client, pkg, price, onDone }: { open: boolean; onClose: () => void; client: Client; pkg: Package | null; price: number | null; onDone: () => void }) {
  const now = new Date();
  const nextM = now.getMonth() === 11 ? 1 : now.getMonth() + 2;
  const [f, setF] = useState({ m: nextM, y: nextM === 1 ? now.getFullYear() + 1 : now.getFullYear(), ads: "" });
  const [loading, setLoading] = useState(false);
  if (!pkg) return null;
  const pad = (n: number) => String(n).padStart(2, "0");
  const label = `${MONTHS[f.m - 1]} ${f.y}`;
  const rows = client.payment_frequency === "biweekly"
    ? [1, 15].map((d, i) => ({ concept: "package", description: `Paquete ${pkg.name} · ${label} (${i + 1}/2)`, due_date: `${f.y}-${pad(f.m)}-${pad(d)}`, amount: Math.round(((price ?? 0) / 2) * 100) / 100 }))
    : [{ concept: "package", description: `Paquete ${pkg.name} · ${label}`, due_date: `${f.y}-${pad(f.m)}-01`, amount: price ?? 0 }];
  if (Number(f.ads) > 0) rows.push({ concept: "ads", description: `Pauta · ${label}`, due_date: `${f.y}-${pad(f.m)}-01`, amount: Number(f.ads) });
  return (
    <Modal open={open} onClose={onClose} size="sm" title="Generar pagos del mes" footer={<>
      <Button variant="ghost" onClick={onClose}>Cancelar</Button>
      <Button variant="primary" loading={loading} onClick={async () => {
        setLoading(true);
        const { error } = await supabaseBrowser().from("payments").insert(rows.map((r) => ({ ...r, client_id: client.id, period_start: `${f.y}-${pad(f.m)}-01`, status: "pending" })));
        setLoading(false);
        if (error) return toast.error(error.message);
        toast.success(`${rows.length} pago(s) creados`); onClose(); onDone();
      }}>Crear pagos</Button>
    </>}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Mes"><Select value={f.m} onChange={(e) => setF({ ...f, m: Number(e.target.value) })}>{MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</Select></Field>
          <Field label="Año"><Input type="number" value={f.y} onChange={(e) => setF({ ...f, y: Number(e.target.value) })} /></Field>
        </div>
        <Field label="Pauta del mes (opcional, MXN)" hint="Lo que el cliente invierte en anuncios"><Input type="number" min={0} value={f.ads} onChange={(e) => setF({ ...f, ads: e.target.value })} /></Field>
        <ul className="rounded-lg bg-crema-deep/60 p-3 text-xs text-carbon/70">
          {rows.map((r) => <li key={r.description} className="flex justify-between gap-3 py-0.5"><span>{r.description} · {fmtDate(r.due_date, "d MMM")}</span><b>{money(r.amount)}</b></li>)}
        </ul>
      </div>
    </Modal>
  );
}
