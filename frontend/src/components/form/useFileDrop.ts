import { type ChangeEvent, type DragEvent, useEffect, useRef, useState } from "react";
import { FILE_RULES, type FileKind, fileProblem } from "@/utils/documentFile";

/** Every picker on screen that takes pasted images; a paste goes to the only one, or the focused one. */
const pasteTargets = new Set<HTMLElement>();

interface FileDropOptions {
	readonly kind: FileKind;
	/** Receives a file that passed the kind's checks. */
	readonly onFile: (file: File) => void;
	readonly disabled?: boolean;
	/** Takes an image pasted with Ctrl/Cmd+V. */
	readonly paste?: boolean;
}

/**
 * The picking behind every upload: the hidden file input, dropping a file on the area and pasting
 * an image. Each file is checked against its kind; the reason a file was refused stays in `problem`.
 */
export function useFileDrop({ kind, onFile, disabled = false, paste = false }: FileDropOptions) {
	const rootRef = useRef<HTMLDivElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const [problem, setProblem] = useState<string | null>(null);
	const [dragging, setDragging] = useState(false);
	const latest = useRef({ kind, onFile });
	latest.current = { kind, onFile };

	function take(file: File | undefined) {
		if (!file) return;
		const found = fileProblem(file, latest.current.kind);
		setProblem(found);
		if (!found) latest.current.onFile(file);
	}
	const takeRef = useRef(take);
	takeRef.current = take;

	useEffect(() => {
		const root = rootRef.current;
		if (!paste || disabled || !root) return;
		pasteTargets.add(root);
		const onPaste = (event: ClipboardEvent) => {
			const mine = pasteTargets.size === 1 || root.contains(document.activeElement);
			if (!mine) return;
			const file = Array.from(event.clipboardData?.files ?? []).find((f) =>
				f.type.startsWith("image/"),
			);
			if (!file) return;
			event.preventDefault();
			takeRef.current(file);
		};
		document.addEventListener("paste", onPaste);
		return () => {
			pasteTargets.delete(root);
			document.removeEventListener("paste", onPaste);
		};
	}, [paste, disabled]);

	const rootProps = {
		ref: rootRef,
		onDragOver: (event: DragEvent) => {
			if (disabled) return;
			event.preventDefault();
			setDragging(true);
		},
		onDragLeave: (event: DragEvent) => {
			if (!rootRef.current?.contains(event.relatedTarget as Node | null)) setDragging(false);
		},
		onDrop: (event: DragEvent) => {
			event.preventDefault();
			setDragging(false);
			if (!disabled) take(event.dataTransfer.files?.[0]);
		},
	};

	const inputProps = {
		ref: inputRef,
		type: "file",
		accept: FILE_RULES[kind].accept,
		disabled,
		tabIndex: -1,
		className: "sr-only",
		onChange: (event: ChangeEvent<HTMLInputElement>) => {
			take(event.target.files?.[0]);
			event.target.value = "";
		},
	};

	return {
		rootProps,
		inputProps,
		dragging,
		problem,
		clearProblem: () => setProblem(null),
		open: () => inputRef.current?.click(),
	};
}
