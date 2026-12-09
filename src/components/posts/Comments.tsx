"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Lock, Send, Trash2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData } from "@/lib/hooks";
import { Avatar, Button, Spinner, Textarea, Toggle } from "@/components/ui";
import { cn, fmtDate } from "@/lib/utils";
import type { Comment } from "@/lib/types";

export function Comments({ target, allowInternal, currentUserId, version, compact }: {
  target: { post_id?: string; task_id?: string; project_id?: string }; allowInternal: boolean; currentUserId: string; version?: number; compact?: boolean;
}) {
  const key = Object.entries(target)[0]!;
  const [body, setBody] = useState("");
  const [internal, setInternal] = useState(false);
  const [sending, setSending] = useState(false);
  const { data, loading, reload } = useData(async () =>
    must(await supabaseBrowser().from("comments").select("*, profiles:user_id(full_name,email,role)").eq(key[0], key[1]!).order("created_at")) as Comment[], [key[1]]);

  async function send() {
    if (!body.trim()) return;
    setSending(true);
    const { error } = await supabaseBrowser().from("comments").insert({ ...target, body: body.trim(), is_internal: allowInternal && internal, user_id: currentUserId, post_version: version ?? null });
    setSending(false);
    if (error) return toast.error(error.message);
    setBody(""); reload();
  }

  return (
    <div>
      {loading ? <Spinner /> : (
        <ul className={cn("space-y-3", compact ? "max-h-72 overflow-y-auto scroll-thin" : "")}>
          {(data ?? []).length === 0 && <li className="text-sm text-carbon/40">Sin comentarios todavía.</li>}
          {(data ?? []).map((c) => {
            const fromClient = c.profiles?.role === "client";
            return (
              <li key={c.id} className={cn("group flex gap-2.5", c.is_internal && "rounded-lg bg-lima/15 p-2")}>
                <Avatar name={c.profiles?.full_name ?? c.profiles?.email} size={24} className={fromClient ? "bg-rosa" : ""} />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] text-carbon/45">
                    <span className="font-medium text-carbon/80">{c.profiles?.full_name ?? c.profiles?.email}</span>
                    {fromClient && <span className="ml-1 text-rosa">· cliente</span>}
                    {c.is_internal && <span className="ml-1 inline-flex items-center gap-0.5 text-carbon/60"><Lock className="h-2.5 w-2.5" />nota interna</span>}
                    {c.post_version ? ` · v${c.post_version}` : ""} · {fmtDate(c.created_at, "d MMM, HH:mm")}
                  </p>
                  <p className="mt-0.5 whitespace-pre-line text-sm text-carbon">{c.body}</p>
                </div>
                {c.user_id === currentUserId && (
                  <button onClick={async () => { await supabaseBrowser().from("comments").delete().eq("id", c.id); reload(); }} className="self-start text-carbon/20 opacity-0 hover:text-rosa group-hover:opacity-100" aria-label="Eliminar"><Trash2 className="h-3.5 w-3.5" /></button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-4">
        <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder={internal ? "Nota privada (el cliente no la verá)" : "Escribe un comentario…"} className={cn("min-h-[64px]", internal && "border-lima bg-lima/5")}
          onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send(); }} />
        <div className="mt-2 flex items-center justify-between">
          {allowInternal ? <Toggle checked={internal} onChange={setInternal} label="Nota interna" /> : <span />}
          <Button size="sm" variant="primary" onClick={send} loading={sending} disabled={!body.trim()}><Send className="h-3 w-3" />Enviar</Button>
        </div>
      </div>
    </div>
  );
}
