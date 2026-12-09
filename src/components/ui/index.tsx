"use client";
import { forwardRef, useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { Loader2, X } from "lucide-react";
import { cn, initials } from "@/lib/utils";
import { POST_STATUS } from "@/lib/constants";
import type { PostStatus } from "@/lib/types";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "accent";
const variants: Record<Variant, string> = {
  primary: "bg-navy text-crema hover:bg-navy-soft",
  accent: "bg-rosa text-white hover:brightness-110",
  secondary: "bg-white text-carbon border border-line hover:border-carbon/25",
  ghost: "text-carbon/70 hover:bg-carbon/[.05] hover:text-carbon",
  danger: "bg-white text-rosa border border-rosa/30 hover:bg-rosa hover:text-white",
};

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "icon"; loading?: boolean }>(
  function Button({ variant = "secondary", size = "md", loading, className, children, disabled, ...rest }, ref) {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          "inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition active:scale-[.98] disabled:pointer-events-none disabled:opacity-50 whitespace-nowrap",
          size === "sm" && "h-8 px-2.5 text-xs",
          size === "md" && "h-9 px-3.5 text-sm",
          size === "icon" && "h-8 w-8 text-sm",
          variants[variant], className,
        )}
        {...rest}
      >
        {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        {children}
      </button>
    );
  },
);

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...p }, ref) {
  return <input ref={ref} className={cn("input", className)} {...p} />;
});
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...p }, ref) {
  return <textarea ref={ref} className={cn("input min-h-[84px] resize-y leading-relaxed", className)} {...p} />;
});
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...p }, ref) {
  return <select ref={ref} className={cn("input appearance-none bg-[length:12px] bg-[right_.75rem_center] bg-no-repeat pr-8", className)}
    style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M3 4.5l3 3 3-3' stroke='%23252727' stroke-opacity='.5' fill='none' stroke-width='1.4'/%3E%3C/svg%3E\")" }} {...p}>{children}</select>;
});

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-carbon/40">{hint}</span>}
    </label>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("h-4 w-4 animate-spin text-carbon/40", className)} />;
}

export function PageLoader() {
  return <div className="flex h-64 items-center justify-center"><Spinner className="h-5 w-5" /></div>;
}

export function StatusBadge({ status, className }: { status: PostStatus; className?: string }) {
  const s = POST_STATUS[status];
  return <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap", s.chip, className)}>{s.label}</span>;
}
export function StatusDot({ status, className }: { status: PostStatus; className?: string }) {
  return <span title={POST_STATUS[status].label} className={cn("inline-block h-2 w-2 shrink-0 rounded-full", POST_STATUS[status].dot, className)} />;
}

export function Avatar({ name, src, size = 28, className }: { name?: string | null; src?: string | null; size?: number; className?: string }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={name ?? ""} width={size} height={size} className={cn("rounded-full object-cover", className)} style={{ width: size, height: size }} />
  ) : (
    <span className={cn("inline-flex items-center justify-center rounded-full bg-navy text-[10px] font-semibold text-crema", className)} style={{ width: size, height: size }}>{initials(name)}</span>
  );
}

export function Empty({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius-xl)] border border-dashed border-line px-6 py-14 text-center">
      {icon && <div className="mb-3 text-carbon/30">{icon}</div>}
      <p className="display text-xl text-navy">{title}</p>
      {children && <p className="mt-1.5 max-w-sm text-sm text-carbon/55">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function PageHeader({ eyebrow, title, children, actions }: { eyebrow?: string; title: ReactNode; children?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="display text-[2.1rem] leading-[1.05] text-navy">{title}</h1>
        {children && <div className="mt-2 text-sm text-carbon/55">{children}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, items, className }: { value: T; onChange: (v: T) => void; items: { value: T; label: ReactNode }[]; className?: string }) {
  return (
    <div className={cn("inline-flex rounded-lg bg-carbon/[.05] p-0.5", className)}>
      {items.map((i) => (
        <button key={i.value} type="button" onClick={() => onChange(i.value)}
          className={cn("flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition",
            value === i.value ? "bg-white text-navy shadow-soft" : "text-carbon/55 hover:text-carbon")}>
          {i.label}
        </button>
      ))}
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, size = "md" }: {
  open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; size?: "sm" | "md" | "lg" | "xl";
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = ""; };
  }, [open, onClose]);
  if (!open || !mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy/30 p-0 backdrop-blur-[2px] sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="modal-title" className={cn("flex max-h-[92vh] w-full animate-in flex-col rounded-t-2xl bg-crema shadow-pop sm:rounded-2xl",
        size === "sm" && "sm:max-w-md", size === "md" && "sm:max-w-xl", size === "lg" && "sm:max-w-3xl", size === "xl" && "sm:max-w-5xl")}>
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 id="modal-title" className="display text-xl text-navy">{title}</h2>
          <button onClick={onClose} className="rounded-md p-1 text-carbon/40 hover:bg-carbon/5 hover:text-carbon" aria-label="Cerrar"><X className="h-4 w-4" /></button>
        </div>
        <div className="scroll-thin overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-6 py-3.5">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/** Confirmación para acciones destructivas */
export function useConfirm() {
  const [state, setState] = useState<{ title: string; body?: string; cta?: string; resolve: (v: boolean) => void } | null>(null);
  const confirm = (title: string, body?: string, cta = "Eliminar") =>
    new Promise<boolean>((resolve) => setState({ title, body, cta, resolve }));
  const node = (
    <Modal open={!!state} size="sm" title={state?.title ?? ""} onClose={() => { state?.resolve(false); setState(null); }}
      footer={<>
        <Button variant="ghost" onClick={() => { state?.resolve(false); setState(null); }}>Cancelar</Button>
        <Button variant="accent" onClick={() => { state?.resolve(true); setState(null); }}>{state?.cta}</Button>
      </>}>
      <p className="text-sm text-carbon/70">{state?.body ?? "Esta acción no se puede deshacer."}</p>
    </Modal>
  );
  return { confirm, node };
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="inline-flex items-center gap-2 text-sm text-carbon/70">
      <span className={cn("relative h-5 w-9 rounded-full transition", checked ? "bg-navy" : "bg-carbon/15")}>
        <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition", checked ? "left-[18px]" : "left-0.5")} />
      </span>
      {label}
    </button>
  );
}

export function SaveIndicator({ state }: { state: "idle" | "saving" | "saved" | "error" }) {
  if (state === "idle") return null;
  return (
    <span className={cn("text-[11px]", state === "error" ? "text-rosa" : "text-carbon/40")}>
      {state === "saving" && "Guardando…"}{state === "saved" && "Guardado"}{state === "error" && "Error al guardar"}
    </span>
  );
}
