"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Button, Field, Input } from "@/components/ui";
import { Wordmark } from "@/components/layout/Wordmark";

type Mode = "signin" | "signup" | "magic" | "reset";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const error = params.get("error");
  const next = params.get("next") ?? "/";
  const site = typeof window !== "undefined" ? window.location.origin : "";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const sb = supabaseBrowser();
    try {
      if (mode === "signin") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.replace(next);
        router.refresh();
      } else if (mode === "signup") {
        if (password.length < 8) throw new Error("La contraseña debe tener al menos 8 caracteres");
        const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: `${site}/auth/callback` } });
        if (error) throw error;
        if (data.session) { router.replace("/"); router.refresh(); }
        else toast.success("Revisa tu correo para confirmar la cuenta.");
      } else if (mode === "magic") {
        const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: `${site}/auth/callback?next=${encodeURIComponent(next)}` } });
        if (error) throw error;
        toast.success("Te enviamos un enlace de acceso.");
      } else {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: `${site}/auth/callback?next=/auth/update-password` });
        if (error) throw error;
        toast.success("Te enviamos un enlace para restablecer tu contraseña.");
      }
    } catch (err) {
      const m = err instanceof Error ? err.message : "No se pudo completar";
      const es: Record<string, string> = {
        "Invalid login credentials": "Correo o contraseña incorrectos",
        "Email not confirmed": "Confirma tu correo desde el enlace que te enviamos (o la invitación) antes de entrar",
        "User already registered": "Ya existe una cuenta con este correo",
      };
      toast.error(es[m] ?? m);
    } finally { setLoading(false); }
  }

  const titles: Record<Mode, string> = {
    signin: "Bienvenida de vuelta", signup: "Crear cuenta", magic: "Acceso sin contraseña", reset: "Restablecer contraseña",
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-navy p-12 text-crema lg:flex lg:flex-col lg:justify-between">
        <Wordmark light className="text-3xl" />
        <div>
          <p className="display max-w-md text-5xl leading-[1.02]">El estudio donde las marcas <em className="text-lima not-italic">toman forma</em>.</p>
          <p className="mt-6 max-w-sm text-sm text-crema/60">Planeación, producción, aprobaciones y entregables de cada cliente, en un solo lugar.</p>
        </div>
        <div className="flex gap-2">
          {["#EB3772", "#C8D25E", "#FAF5EF", "#252727"].map((c) => <span key={c} className="h-2 w-10 rounded-full" style={{ background: c }} />)}
        </div>
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full border border-crema/10" />
        <div className="pointer-events-none absolute -right-8 top-40 h-40 w-40 rounded-full bg-rosa/90 mix-blend-screen blur-[2px]" />
      </aside>
      <main className="flex items-center justify-center px-6 py-16">
        <form onSubmit={submit} className="w-full max-w-sm animate-in">
          <div className="mb-10 lg:hidden"><Wordmark /></div>
          <p className="eyebrow mb-2">ECCOLA STUDIO</p>
          <h1 className="display text-3xl text-navy">{titles[mode]}</h1>
          {error && <p className="mt-4 rounded-lg bg-rosa/10 px-3 py-2 text-sm text-rosa">{error === "inactive" ? "Tu cuenta está desactivada." : error}</p>}
          <div className="mt-8 space-y-4">
            {mode === "signup" && <Field label="Nombre"><Input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></Field>}
            <Field label="Correo"><Input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Field>
            {(mode === "signin" || mode === "signup") && (
              <Field label="Contraseña"><Input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={mode === "signup" ? 8 : undefined} /></Field>
            )}
          </div>
          <Button type="submit" variant="primary" loading={loading} className="mt-6 h-10 w-full">
            {mode === "signin" ? "Entrar" : mode === "signup" ? "Crear cuenta" : "Enviar enlace"}
          </Button>
          <div className="mt-6 flex flex-wrap justify-between gap-2 text-xs text-carbon/55">
            {mode !== "signin" && <button type="button" className="link" onClick={() => setMode("signin")}>Entrar con contraseña</button>}
            {mode === "signin" && <button type="button" className="link" onClick={() => setMode("magic")}>Recibir enlace por correo</button>}
            {mode === "signin" && <button type="button" className="link" onClick={() => setMode("reset")}>Olvidé mi contraseña</button>}
          </div>
          {mode === "signin" && (
            <p className="mt-10 text-xs text-carbon/45">¿Primera instalación? <button type="button" className="link" onClick={() => setMode("signup")}>Crea la cuenta de administración</button>. El resto del equipo y los clientes entran por invitación.</p>
          )}
        </form>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>;
}
