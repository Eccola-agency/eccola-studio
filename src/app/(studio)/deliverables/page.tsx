"use client";
import { Suspense } from "react";
import { DeliverablesManager } from "@/components/deliverable/DeliverablesManager";
import { PageLoader } from "@/components/ui";
export default function Page() { return <Suspense fallback={<PageLoader />}><DeliverablesManager /></Suspense>; }
