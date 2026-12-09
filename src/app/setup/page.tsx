import { Wordmark } from "@/components/layout/Wordmark";

export const metadata = { title: "Configuración inicial" };

export default function SetupPage() {
  const ok = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return (
    <main className="mx-auto max-w-2xl px-6 py-20">
      <Wordmark />
      <h1 className="display mt-10 text-4xl text-navy">Conecta ECCOLA STUDIO con Supabase</h1>
      <p className="mt-3 text-carbon/60">{ok ? "Las variables están configuradas. Ya puedes iniciar sesión." : "La aplicación necesita una base de datos para funcionar. Son cuatro pasos:"}</p>
      <ol className="mt-8 space-y-5 text-sm leading-relaxed">
        <li><b>1.</b> Crea un proyecto en supabase.com.</li>
        <li><b>2.</b> En el SQL Editor ejecuta, en orden, los archivos de <code>supabase/migrations/</code>.</li>
        <li><b>3.</b> Copia <code>.env.example</code> a <code>.env.local</code> y completa <code>NEXT_PUBLIC_SUPABASE_URL</code>, <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> y <code>SUPABASE_SERVICE_ROLE_KEY</code>.</li>
        <li><b>4.</b> Reinicia la app y crea tu cuenta en <code>/login</code>: el primer usuario se convierte en administrador.</li>
      </ol>
      {ok && <a href="/login" className="mt-10 inline-flex h-10 items-center rounded-lg bg-navy px-5 text-sm font-medium text-crema">Ir a iniciar sesión</a>}
    </main>
  );
}
