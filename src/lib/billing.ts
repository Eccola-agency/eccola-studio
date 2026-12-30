import { addDays, addMonths, format, parseISO } from "date-fns";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Payment } from "@/lib/types";

/** Siguiente fecha de pago: un mes o 15 días después */
export function nextDueDate(fromISO: string, frequency: string) {
  const d = parseISO(fromISO);
  return format(frequency === "biweekly" ? addDays(d, 15) : addMonths(d, 1), "yyyy-MM-dd");
}

/** Próximo pago pendiente (o vencido) más cercano */
export function nextPending(payments: Payment[]) {
  return payments
    .filter((p) => (p.status === "pending" || p.status === "overdue") && p.due_date)
    .sort((a, b) => a.due_date!.localeCompare(b.due_date!))[0] ?? null;
}

/**
 * Al registrar un pago del paquete, crea el siguiente pago pendiente
 * (un mes o una quincena después de la fecha en que se pagó), si aún no existe.
 */
export async function ensureNextPayment(sb: SupabaseClient, clientId: string, paid: Pick<Payment, "concept" | "amount" | "paid_at" | "due_date">) {
  if (paid.concept !== "package") return null;
  const base = paid.paid_at ?? paid.due_date;
  if (!base) return null;
  const { data: c } = await sb.from("clients").select("payment_frequency, package_price, packages(name, price)").eq("id", clientId).single();
  const cl = c as unknown as { payment_frequency: string; package_price: number | null; packages: { name: string; price: number | null } | null } | null;
  const freq = cl?.payment_frequency ?? "monthly";
  const due = nextDueDate(base, freq);
  const { data: existing } = await sb.from("payments").select("id").eq("client_id", clientId).eq("concept", "package").in("status", ["pending", "overdue"]).gt("due_date", base).limit(1);
  if (existing && existing.length) return null;
  const full = cl?.package_price ?? cl?.packages?.price ?? null;
  const amount = full != null ? (freq === "biweekly" ? Math.round((full / 2) * 100) / 100 : full) : Number(paid.amount);
  const label = cl?.packages?.name ? `Paquete ${cl.packages.name}` : "Paquete";
  const { error } = await sb.from("payments").insert({ client_id: clientId, concept: "package", description: `${label} · ${freq === "biweekly" ? "pago quincenal" : "pago mensual"}`, due_date: due, period_start: due, amount, status: "pending" });
  return error ? null : due;
}
