import { useEditorState, type Editor } from "@tiptap/react";
import {
  Bold,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Redo2,
  Underline,
  Undo2,
} from "lucide-react";
import { IconButton } from "./ui";

export function Toolbar({ editor }: { editor: Editor }) {
  // Re-render when the selection or formatting changes.
  const active = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      underline: editor.isActive("underline"),
      h1: editor.isActive("heading", { level: 1 }),
      h2: editor.isActive("heading", { level: 2 }),
      h3: editor.isActive("heading", { level: 3 }),
      bullets: editor.isActive("bulletList"),
      numbers: editor.isActive("orderedList"),
      canUndo: editor.can().undo(),
      canRedo: editor.can().redo(),
    }),
  });

  const chain = () => editor.chain().focus();
  const toggles = [
    { label: "Bold", Icon: Bold, on: active.bold, run: () => chain().toggleBold().run() },
    { label: "Italic", Icon: Italic, on: active.italic, run: () => chain().toggleItalic().run() },
    {
      label: "Underline",
      Icon: Underline,
      on: active.underline,
      run: () => chain().toggleUnderline().run(),
    },
    {
      label: "Heading 1",
      Icon: Heading1,
      on: active.h1,
      run: () => chain().toggleHeading({ level: 1 }).run(),
    },
    {
      label: "Heading 2",
      Icon: Heading2,
      on: active.h2,
      run: () => chain().toggleHeading({ level: 2 }).run(),
    },
    {
      label: "Heading 3",
      Icon: Heading3,
      on: active.h3,
      run: () => chain().toggleHeading({ level: 3 }).run(),
    },
    {
      label: "Bullet list",
      Icon: List,
      on: active.bullets,
      run: () => chain().toggleBulletList().run(),
    },
    {
      label: "Numbered list",
      Icon: ListOrdered,
      on: active.numbers,
      run: () => chain().toggleOrderedList().run(),
    },
  ];

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      onMouseDown={(e) => e.preventDefault()} // keep the text selection
      className="sticky top-3 z-10 mx-auto mt-5 flex w-fit flex-wrap justify-center gap-1 rounded-2xl bg-white p-1.5 shadow-sheet ring-1 ring-line"
    >
      {toggles.map(({ label, Icon, on, run }) => (
        <IconButton key={label} label={label} aria-pressed={on} onClick={run}>
          <Icon size={18} />
        </IconButton>
      ))}
      <IconButton label="Undo" disabled={!active.canUndo} onClick={() => chain().undo().run()}>
        <Undo2 size={18} />
      </IconButton>
      <IconButton label="Redo" disabled={!active.canRedo} onClick={() => chain().redo().run()}>
        <Redo2 size={18} />
      </IconButton>
    </div>
  );
}
