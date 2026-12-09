"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { AgencySettings, Profile } from "./types";
import { errMsg } from "./utils";

/** Consulta simple con estados de carga/error y recarga */
export function useData<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const load = useCallback(async () => {
    setLoading(true);
    try { setData(await fnRef.current()); setError(null); }
    catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, deps);
  return { data, setData, error, loading, reload: load };
}

/** Lanza si la respuesta de Supabase trae error */
export function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

/** Guardado automático con debounce. El primer valor cargado es la línea base: no se guarda. */
export function useAutosave<T>(value: T, save: (v: T) => Promise<void>, delay = 900) {
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const baseline = useRef<string | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;
  const serialized = value == null ? null : JSON.stringify(value);
  useEffect(() => {
    if (serialized == null) return;
    if (baseline.current == null) { baseline.current = serialized; return; }
    if (serialized === baseline.current) return;
    setState("saving");
    const t = setTimeout(async () => {
      try { await saveRef.current(value); baseline.current = serialized; setState("saved"); }
      catch (e) { setState("error"); toast.error(errMsg(e)); }
    }, delay);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serialized, delay]);
  return state;
}

export interface SessionCtx { profile: Profile; agency: AgencySettings | null; agencyLogoUrl: string | null }
export const SessionContext = createContext<SessionCtx | null>(null);
export function useSession() {
  const c = useContext(SessionContext);
  if (!c) throw new Error("SessionContext no disponible");
  return c;
}
