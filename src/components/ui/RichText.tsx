"use client";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { useEffect, useState } from "react";
import { Bold, Copy, Italic, Link2, List, ListOrdered, Smile, Heading3, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { cn, stripHtml } from "@/lib/utils";
import { cleanHtml } from "@/lib/sanitize";

const EMOJIS = "✨🔥💖💫🌸🌿☕️🍰🎉🙌👏💡📌📍🛍️💬👉👇✅⭐️❤️🤍🖤💚💛💙💜🤩😍😊😂🥹😎🫶🙏🎁🗓️⏰📸🎬🎥🎶🏷️💯⚡️🌞🌙".match(/\p{Extended_Pictographic}️?/gu) ?? [];

export function RichText({ value, onChange, placeholder, className, minimal, readOnly }: {
  value: string | null; onChange?: (html: string) => void; placeholder?: string; className?: string; minimal?: boolean; readOnly?: boolean;
}) {
  const [emoji, setEmoji] = useState(false);
  const editor = useEditor({
    immediatelyRender: false,
    editable: !readOnly,
    extensions: [
      StarterKit.configure({ heading: { levels: [3] } }),
      Placeholder.configure({ placeholder: placeholder ?? "" }),
      Link.configure({ openOnClick: false, autolink: true, HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" } }),
    ],
    content: value ?? "",
    editorProps: { attributes: { class: "prose-eccola px-3 py-2.5" } },
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      onChange?.(html === "<p></p>" ? "" : html);
    },
  });

  // Sincronizar cuando el valor cambia desde fuera (p. ej., restaurar versión)
  useEffect(() => {
    if (!editor) return;
    const current = editor.getHTML();
    const incoming = value ?? "";
    if (incoming !== current && !(incoming === "" && current === "<p></p>")) editor.commands.setContent(incoming, { emitUpdate: false });
  }, [value, editor]);

  if (readOnly) return <div className={cn("prose-eccola", className)} dangerouslySetInnerHTML={{ __html: cleanHtml(value) }} />;

  const btn = (active: boolean, onClick: () => void, Icon: typeof Bold, label: string) => (
    <button type="button" title={label} aria-label={label} onMouseDown={(e) => e.preventDefault()} onClick={onClick}
      className={cn("rounded p-1.5 text-carbon/45 hover:bg-carbon/5 hover:text-carbon", active && "bg-carbon/[.07] text-navy")}>
      <Icon className="h-3.5 w-3.5" />
    </button>
  );

  return (
    <div className={cn("relative rounded-lg border border-line bg-white transition focus-within:border-navy/40 focus-within:ring-4 focus-within:ring-navy/[.06]", className)}>
      {editor && (
        <div className="flex flex-wrap items-center gap-0.5 border-b border-line/70 px-1.5 py-1">
          {btn(editor.isActive("bold"), () => editor.chain().focus().toggleBold().run(), Bold, "Negrita")}
          {btn(editor.isActive("italic"), () => editor.chain().focus().toggleItalic().run(), Italic, "Cursiva")}
          {!minimal && btn(editor.isActive("heading"), () => editor.chain().focus().toggleHeading({ level: 3 }).run(), Heading3, "Subtítulo")}
          {btn(editor.isActive("bulletList"), () => editor.chain().focus().toggleBulletList().run(), List, "Lista")}
          {btn(editor.isActive("orderedList"), () => editor.chain().focus().toggleOrderedList().run(), ListOrdered, "Lista numerada")}
          {btn(editor.isActive("link"), () => {
            if (editor.isActive("link")) return editor.chain().focus().unsetLink().run();
            const url = window.prompt("URL del enlace");
            if (url) editor.chain().focus().extendMarkRange("link").setLink({ href: /^https?:\/\//.test(url) ? url : `https://${url}` }).run();
          }, Link2, "Enlace")}
          {btn(emoji, () => setEmoji(!emoji), Smile, "Emojis")}
          {btn(false, () => editor.chain().focus().undo().run(), Undo2, "Deshacer")}
          <button type="button" onClick={async () => { await navigator.clipboard.writeText(stripHtml(editor.getHTML())); toast.success("Texto copiado"); }}
            className="ml-auto flex items-center gap-1 rounded px-2 py-1 text-[11px] text-carbon/45 hover:bg-carbon/5 hover:text-carbon"><Copy className="h-3 w-3" />Copiar</button>
        </div>
      )}
      {emoji && editor && (
        <div className="flex flex-wrap gap-0.5 border-b border-line/70 px-2 py-1.5">
          {EMOJIS.map((e, i) => <button key={i} type="button" onMouseDown={(ev) => ev.preventDefault()} onClick={() => editor.chain().focus().insertContent(e).run()} className="rounded px-1 text-base hover:bg-carbon/5">{e}</button>)}
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}
