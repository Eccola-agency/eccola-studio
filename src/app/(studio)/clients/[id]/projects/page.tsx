"use client";
import { use } from "react";
import { ProjectsView } from "@/components/projects/ProjectsView";
export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <ProjectsView clientId={id} />;
}
