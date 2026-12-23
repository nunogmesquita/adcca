import Link from "@tiptap/extension-link";
import TextAlign from "@tiptap/extension-text-align";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useCallback, useEffect, useRef } from "react";
import {
	FaAlignCenter,
	FaAlignJustify,
	FaAlignLeft,
	FaAlignRight,
	FaBold,
	FaItalic,
	FaLink,
	FaListOl,
	FaListUl,
	FaUnderline,
	FaUnlink,
} from "react-icons/fa";
import { t } from "@/i18n";

interface RichTextEditorProps {
	value: string;
	onChange: (html: string) => void;
	placeholder?: string;
}

export function RichTextEditor({ value, onChange, placeholder }: Readonly<RichTextEditorProps>) {
	const onChangeRef = useRef(onChange);
	onChangeRef.current = onChange;

	const editor = useEditor({
		extensions: [
			StarterKit.configure({
				heading: { levels: [2, 3] },
				// Link is configured below with safe attributes; StarterKit's own copy would clash.
				link: false,
			}),
			TextAlign.configure({ types: ["heading", "paragraph"] }),
			Link.configure({
				openOnClick: false,
				HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
			}),
		],
		content: value,
		onUpdate: ({ editor: ed }) => {
			onChangeRef.current(ed.getHTML());
		},
		editorProps: {
			attributes: {
				class: "prose-content min-h-[200px] px-3 py-2.5 text-sm focus:outline-none",
				...(placeholder ? { "data-placeholder": placeholder } : {}),
			},
		},
	});

	// Sync external value changes (e.g. when loading an existing article)
	const initializedRef = useRef(false);
	useEffect(() => {
		if (!editor) return;
		if (!initializedRef.current) {
			initializedRef.current = true;
			return;
		}
		const currentHtml = editor.getHTML();
		if (value !== currentHtml) {
			editor.commands.setContent(value, { emitUpdate: false });
		}
	}, [value, editor]);

	const setLink = useCallback(() => {
		if (!editor) return;
		const previousUrl = editor.getAttributes("link").href ?? "";
		const url = window.prompt(t("common.editor.linkPrompt"), previousUrl);
		if (url === null) return;
		if (url === "") {
			editor.chain().focus().extendMarkRange("link").unsetLink().run();
			return;
		}
		editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
	}, [editor]);

	if (!editor) return null;

	return (
		<div className="overflow-hidden rounded border border-outline bg-surface focus-within:border-primary">
			<Toolbar editor={editor} onSetLink={setLink} />
			<EditorContent editor={editor} />
		</div>
	);
}

const ALIGNMENTS = [
	{ value: "left", title: "common.editor.alignLeft", Icon: FaAlignLeft },
	{ value: "center", title: "common.editor.alignCenter", Icon: FaAlignCenter },
	{ value: "right", title: "common.editor.alignRight", Icon: FaAlignRight },
	{ value: "justify", title: "common.editor.alignJustify", Icon: FaAlignJustify },
] as const;

interface ToolbarProps {
	editor: ReturnType<typeof useEditor> & {};
	onSetLink: () => void;
}

function Toolbar({ editor, onSetLink }: Readonly<ToolbarProps>) {
	return (
		<div
			className="flex flex-wrap items-center gap-0.5 border-b border-outline bg-surface-dim px-2 py-1.5"
			role="toolbar"
			aria-label={t("common.editor.formattingToolbar")}
		>
			<ToolbarButton
				active={editor.isActive("bold")}
				onClick={() => editor.chain().focus().toggleBold().run()}
				title={t("common.editor.bold")}
			>
				<FaBold className="h-3.5 w-3.5" />
			</ToolbarButton>

			<ToolbarButton
				active={editor.isActive("italic")}
				onClick={() => editor.chain().focus().toggleItalic().run()}
				title={t("common.editor.italic")}
			>
				<FaItalic className="h-3.5 w-3.5" />
			</ToolbarButton>

			<ToolbarButton
				active={editor.isActive("underline")}
				onClick={() => editor.chain().focus().toggleUnderline().run()}
				title={t("common.editor.underline")}
			>
				<FaUnderline className="h-3.5 w-3.5" />
			</ToolbarButton>

			<ToolbarDivider />

			<ToolbarButton
				active={editor.isActive("heading", { level: 2 })}
				onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
				title={t("common.editor.heading2")}
			>
				<span className="text-xs font-bold">H2</span>
			</ToolbarButton>

			<ToolbarButton
				active={editor.isActive("heading", { level: 3 })}
				onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
				title={t("common.editor.heading3")}
			>
				<span className="text-xs font-bold">H3</span>
			</ToolbarButton>

			<ToolbarDivider />

			{ALIGNMENTS.map(({ value, title, Icon }) => (
				<ToolbarButton
					key={value}
					active={editor.isActive({ textAlign: value })}
					onClick={() => editor.chain().focus().setTextAlign(value).run()}
					title={t(title)}
				>
					<Icon className="h-3.5 w-3.5" />
				</ToolbarButton>
			))}

			<ToolbarDivider />

			<ToolbarButton
				active={editor.isActive("bulletList")}
				onClick={() => editor.chain().focus().toggleBulletList().run()}
				title={t("common.editor.bulletList")}
			>
				<FaListUl className="h-3.5 w-3.5" />
			</ToolbarButton>

			<ToolbarButton
				active={editor.isActive("orderedList")}
				onClick={() => editor.chain().focus().toggleOrderedList().run()}
				title={t("common.editor.orderedList")}
			>
				<FaListOl className="h-3.5 w-3.5" />
			</ToolbarButton>

			<ToolbarDivider />

			<ToolbarButton
				active={editor.isActive("link")}
				onClick={onSetLink}
				title={t("common.editor.link")}
			>
				<FaLink className="h-3.5 w-3.5" />
			</ToolbarButton>

			{editor.isActive("link") && (
				<ToolbarButton
					active={false}
					onClick={() => editor.chain().focus().unsetLink().run()}
					title={t("common.editor.unlink")}
				>
					<FaUnlink className="h-3.5 w-3.5" />
				</ToolbarButton>
			)}
		</div>
	);
}

interface ToolbarButtonProps {
	active: boolean;
	onClick: () => void;
	title: string;
	children: React.ReactNode;
}

function ToolbarButton({ active, onClick, title, children }: Readonly<ToolbarButtonProps>) {
	return (
		<button
			type="button"
			onClick={onClick}
			title={title}
			aria-label={title}
			aria-pressed={active}
			className={`flex h-9 w-9 cursor-pointer items-center justify-center transition-colors pointer-coarse:h-11 pointer-coarse:w-11 ${
				active
					? "bg-navy-fill text-on-navy-fill"
					: "text-on-surface-variant hover:bg-surface-container-high"
			}`}
		>
			{children}
		</button>
	);
}

function ToolbarDivider() {
	return <div className="mx-1 h-5 w-px bg-outline" aria-hidden="true" />;
}
