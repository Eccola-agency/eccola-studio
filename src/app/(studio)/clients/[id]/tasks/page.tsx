"use client";
import { use } from "react";
import { TasksView } from "@/components/tasks/TasksView";
export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <TasksView clientId={id} />;
}
