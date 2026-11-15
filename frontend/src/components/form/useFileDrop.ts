import { type ChangeEvent, type DragEvent, useEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { FILE_RULES, type FileKind, fileProblem } from "@/utils/documentFile";

/** Every picker on screen that takes pasted images; a paste goes to the only one, or the focused one. */
const pasteTargets = new Set<HTMLElement>();

interface FileDropOptions {
	readonly kind: FileKind;
	/** Receives a file that passed the kind's checks. */
	readonly onFile?: (file: File) => void;
	/** With [multiple], receives every file that passed; the others are counted in `problem`. */
	readonly onFiles?: (files: File[]) => void;
	readonly multiple?: boolean;
	readonly disabled?: boolean;
	/** Takes an image pasted with Ctrl/Cmd+V. */
	readonly paste?: boolean;
}

/**
 * The picking behind every upload: the hidden file input, dropping a file on the area and pasting
 * an image. Each file is checked against its kind; the reason a file was refused stays in `problem`.
 */
export function useFileDrop({
	kind,
	onFile,
	onFiles,
	multiple = false,
	disabled = false,
	paste = false,
}: FileDropOptions) {
	const rootRef = useRef<HTMLDivElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const [problem, setProblem] = useState<string | null>(null);
	const [dragging, setDragging] = useState(false);
	const latest = useRef({ kind, onFile, onFiles, multiple });
	latest.current = { kind, onFile, onFiles, multiple };

	function take(files: readonly File[]) {
		const picked = latest.current.multiple ? files : files.slice(0, 1);
		if (picked.length === 0) return;
		const problems = picked.map((file) => fileProblem(file, latest.current.kind));
		const accepted = picked.filter((_, i) => problems[i] === null);
		const refused = problems.filter((p): p is string => p !== null);
		if (!latest.current.multiple) {
			setProblem(refused[0] ?? null);
			if (accepted[0]) latest.current.onFile?.(accepted[0]);
			return;
		}
		setProblem(
			refused.length > 0
				? t("components.files.someRefused", { count: refused.length, reason: refused[0] ?? "" })
				: null,
		);
		if (accepted.length > 0) latest.current.onFiles?.(accepted);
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
			takeRef.current([file]);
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
			if (!disabled) take(Array.from(event.dataTransfer.files ?? []));
		},
	};

	const inputProps = {
		ref: inputRef,
		type: "file",
		accept: FILE_RULES[kind].accept,
		multiple,
		disabled,
		tabIndex: -1,
		className: "sr-only",
		onChange: (event: ChangeEvent<HTMLInputElement>) => {
			take(Array.from(event.target.files ?? []));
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
