"use client";
import { Suspense, use } from "react";
import { DeliverablesManager } from "@/components/deliverable/DeliverablesManager";
import { PageLoader } from "@/components/ui";
export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <Suspense fallback={<PageLoader />}><DeliverablesManager clientId={id} /></Suspense>;
}
