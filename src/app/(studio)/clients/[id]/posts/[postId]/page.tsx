"use client";
import { use } from "react";
import { PostEditor } from "@/components/posts/PostEditor";

export default function Page({ params }: { params: Promise<{ id: string; postId: string }> }) {
  const { id, postId } = use(params);
  return <PostEditor key={postId} clientId={id} postId={postId} />;
}
