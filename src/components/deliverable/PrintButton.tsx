"use client";
export function PrintButton() {
  return <button onClick={() => window.print()} className="inline-flex h-9 items-center rounded-lg border border-line bg-white px-3.5 text-sm font-medium text-navy">Imprimir</button>;
}
