"use client";
import { use } from "react";
import { CalendarView } from "@/components/posts/CalendarView";
export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <CalendarView clientId={id} title="Calendario de la marca" />;
}
