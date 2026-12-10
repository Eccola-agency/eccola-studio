"use client";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Heart, MessageCircle, Send, Bookmark, Play, ImageOff } from "lucide-react";
import { useSignedUrls, isVideo } from "@/lib/storage";
import { cn, stripHtml } from "@/lib/utils";
import type { Post } from "@/lib/types";

/** Vista previa estilo feed (no imita la interfaz oficial; sirve para revisar composición y caption) */
export function PostPreview({ post, clientName, logoUrl }: { post: Pick<Post, "format" | "cover_path" | "slides" | "copy_out" | "hashtags" | "placeholder_color" | "final_path">; clientName: string; logoUrl?: string | null }) {
  const [i, setI] = useState(0);
  const isCarousel = post.format === "carousel" && post.slides.length > 0;
  const paths = isCarousel ? post.slides.map((s) => s.image_path) : [post.cover_path];
  const urls = useSignedUrls([...paths, post.final_path]);
  const current = paths[Math.min(i, paths.length - 1)];
  const url = current ? urls[current] : undefined;
  const vertical = post.format === "reel" || post.format === "story" || post.format === "video";
  const caption = stripHtml(post.copy_out);

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white">
      <div className="flex items-center gap-2 px-3 py-2.5">
        <div className="h-7 w-7 overflow-hidden rounded-full bg-gradient-to-br from-rosa to-lima p-[1.5px]">
          <div className="h-full w-full overflow-hidden rounded-full bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {logoUrl && <img src={logoUrl} alt="" className="h-full w-full object-contain" />}
          </div>
        </div>
        <span className="text-[13px] font-semibold">{clientName.toLowerCase().replace(/\s+/g, "")}</span>
      </div>
      <div className={cn("relative bg-crema-deep", vertical ? "aspect-[9/16] max-h-[520px] mx-auto" : "aspect-[4/5]")} style={!url && post.placeholder_color ? { background: post.placeholder_color } : undefined}>
        {vertical && post.final_path && isVideo(post.final_path) && urls[post.final_path] ? (
          <video src={urls[post.final_path]} poster={url && !isVideo(current) ? url : undefined} className="h-full w-full object-cover" playsInline controls preload="metadata" />
        ) : url ? (isVideo(current) ? <video src={url} className="h-full w-full object-cover" muted playsInline controls /> : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" className="h-full w-full object-cover" />
        )) : <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-carbon/35"><ImageOff className="h-6 w-6" strokeWidth={1.3} />Pendiente de diseño</div>}
        {post.format === "reel" && url && !(post.final_path && isVideo(post.final_path)) && <Play className="absolute right-3 top-3 h-5 w-5 fill-white text-white drop-shadow" />}
        {isCarousel && paths.length > 1 && (
          <>
            {i > 0 && <button onClick={() => setI(i - 1)} className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-white/85 p-1 shadow"><ChevronLeft className="h-4 w-4" /></button>}
            {i < paths.length - 1 && <button onClick={() => setI(i + 1)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-white/85 p-1 shadow"><ChevronRight className="h-4 w-4" /></button>}
            <span className="absolute right-3 top-3 rounded-full bg-carbon/60 px-2 py-0.5 text-[10px] text-white">{i + 1}/{paths.length}</span>
          </>
        )}
      </div>
      {isCarousel && paths.length > 1 && (
        <div className="flex justify-center gap-1 pt-2">{paths.map((_, j) => <span key={j} className={cn("h-1.5 w-1.5 rounded-full", j === i ? "bg-rosa" : "bg-carbon/15")} />)}</div>
      )}
      <div className="flex items-center gap-3 px-3 pt-2.5 text-carbon">
        <Heart className="h-5 w-5" strokeWidth={1.6} /><MessageCircle className="h-5 w-5" strokeWidth={1.6} /><Send className="h-5 w-5" strokeWidth={1.6} />
        <Bookmark className="ml-auto h-5 w-5" strokeWidth={1.6} />
      </div>
      <div className="whitespace-pre-line px-3 pb-3 pt-2 text-[13px] leading-snug">
        {caption || post.hashtags ? (
          <><span className="font-semibold">{clientName.toLowerCase().replace(/\s+/g, "")} </span>{caption}{post.hashtags && <span className="text-navy/70">{"\n"}{post.hashtags}</span>}</>
        ) : <span className="text-carbon/35">El copy out aparecerá aquí.</span>}
      </div>
    </div>
  );
}
