"use client";
import { use } from "react";
import { LibraryView } from "@/components/library/LibraryView";
export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <LibraryView clientId={id} />;
}
