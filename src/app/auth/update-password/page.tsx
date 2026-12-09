"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Button, Field, Input } from "@/components/ui";
import { Wordmark } from "@/components/layout/Wordmark";

export default function UpdatePassword() {
  const router = useRouter();
  const [pw, setPw] = useState("");
  const [loading, setLoading] = useState(false);
  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <form className="w-full max-w-sm" onSubmit={async (e) => {
        e.preventDefault();
        if (pw.length < 8) return toast.error("Mínimo 8 caracteres");
        setLoading(true);
        const { error } = await supabaseBrowser().auth.updateUser({ password: pw });
        setLoading(false);
        if (error) return toast.error(error.message);
        toast.success("Contraseña guardada");
        router.replace("/"); router.refresh();
      }}>
        <Wordmark />
        <h1 className="display mt-8 text-3xl text-navy">Define tu contraseña</h1>
        <Field label="Nueva contraseña" className="mt-6"><Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" required /></Field>
        <Button type="submit" variant="primary" loading={loading} className="mt-5 h-10 w-full">Guardar y entrar</Button>
      </form>
    </main>
  );
}
