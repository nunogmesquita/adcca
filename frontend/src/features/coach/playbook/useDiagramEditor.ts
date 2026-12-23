import { useCallback, useRef, useState } from "react";
import type { CourtView, DiagramFrame } from "@/api/coachMoves";
import { addStep, type DiagramTool, emptyFrame } from "./diagramEdits";

const MAX_HISTORY = 50;

/**
 * The state of drawing a move: which step and item are picked, the tool in hand, and undo/redo over
 * the steps. The steps themselves belong to the caller, who gets every change through `onChange`.
 */
export function useDiagramEditor(
	frames: DiagramFrame[],
	onChange: (frames: DiagramFrame[]) => void,
) {
	const [step, setStep] = useState(0);
	const [selection, setSelection] = useState<readonly number[]>([]);
	const setSelected = (index: number | null) => setSelection(index == null ? [] : [index]);
	const [tool, setTool] = useState<DiagramTool>("SELECT");
	const past = useRef<DiagramFrame[][]>([]);
	const future = useRef<DiagramFrame[][]>([]);
	const [, rerender] = useState(0);

	const steps = frames.length > 0 ? frames : [emptyFrame()];
	const current = Math.min(step, steps.length - 1);
	const frame = steps[current] ?? emptyFrame();

	/** Saves the steps as they are, so the next change can be undone. */
	const checkpoint = useCallback(() => {
		past.current = [...past.current.slice(-MAX_HISTORY + 1), steps];
		future.current = [];
		rerender((n) => n + 1);
	}, [steps]);

	/** Changes the current step without a checkpoint: for each move of a drag. */
	const replace = useCallback(
		(change: (frame: DiagramFrame) => DiagramFrame) => {
			onChange(steps.map((f, i) => (i === current ? change(f) : f)));
		},
		[steps, current, onChange],
	);

	const edit = useCallback(
		(change: (frame: DiagramFrame) => DiagramFrame) => {
			checkpoint();
			replace(change);
		},
		[checkpoint, replace],
	);

	const undo = () => {
		const previous = past.current.at(-1);
		if (!previous) return;
		past.current = past.current.slice(0, -1);
		future.current = [steps, ...future.current];
		setSelected(null);
		onChange(previous);
	};

	const redo = () => {
		const next = future.current[0];
		if (!next) return;
		future.current = future.current.slice(1);
		past.current = [...past.current, steps];
		setSelected(null);
		onChange(next);
	};

	const goTo = (index: number) => {
		setStep(index);
		setSelected(null);
	};

	const addAfterCurrent = () => {
		checkpoint();
		const next = addStep(steps, current);
		onChange(next);
		if (next.length > steps.length) goTo(current + 1);
	};

	const removeCurrent = () => {
		if (steps.length <= 1) return;
		checkpoint();
		onChange(steps.filter((_, i) => i !== current));
		goTo(Math.max(0, current - 1));
	};

	/** The view is the same for every step, so a move reads as one picture moving. */
	const setView = (view: CourtView) => {
		checkpoint();
		onChange(steps.map((f) => ({ ...f, view })));
	};

	return {
		steps,
		current,
		frame,
		/** Every picked item; [selected] is the item when it is the only one. */
		selection,
		selected: selection.length === 1 ? (selection[0] ?? null) : null,
		setSelected,
		/** Adds an item to the picked ones, or takes it out. */
		toggleSelected: (index: number) =>
			setSelection((now) =>
				now.includes(index) ? now.filter((i) => i !== index) : [...now, index],
			),
		tool,
		setTool: (next: DiagramTool) => {
			setTool(next);
			if (next !== "SELECT") setSelected(null);
		},
		checkpoint,
		replace,
		edit,
		undo,
		redo,
		canUndo: past.current.length > 0,
		canRedo: future.current.length > 0,
		goTo,
		addAfterCurrent,
		removeCurrent,
		setView,
	};
}

export type DiagramEditor = ReturnType<typeof useDiagramEditor>;
