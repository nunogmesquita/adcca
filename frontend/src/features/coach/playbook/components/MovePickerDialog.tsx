import { useEffect, useState } from "react";
import { fetchMoves, type MoveSummary } from "@/api/coachMoves";
import { Alert, Button, Dialog, DialogFooter, EmptyState } from "@/components/ui";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { t } from "@/i18n";
import { MoveThumb } from "./MoveThumb";

interface MovePickerDialogProps {
	/** Moves already in the chapter, left out of the list. */
	readonly exclude: string[];
	readonly onAdd: (moves: MoveSummary[]) => void;
	readonly onClose: () => void;
}

/** Picks moves from the club library to add to a chapter, several at once. */
export function MovePickerDialog({ exclude, onAdd, onClose }: MovePickerDialogProps) {
	const [query, setQuery] = useState("");
	const [items, setItems] = useState<MoveSummary[]>([]);
	const [picked, setPicked] = useState<MoveSummary[]>([]);
	const [error, setError] = useState<string | null>(null);
	const excluded = exclude.join(",");

	const debouncedQuery = useDebouncedValue(query, 200);

	useEffect(() => {
		let cancelled = false;
		fetchMoves({ q: debouncedQuery || undefined })
			.then((found) => !cancelled && setItems(found.filter((m) => !excluded.includes(m.id))))
			.catch(
				(err) =>
					!cancelled && setError(err instanceof Error ? err.message : t("coach.moves.errorLoad")),
			);
		return () => {
			cancelled = true;
		};
	}, [debouncedQuery, excluded]);

	const toggle = (move: MoveSummary) =>
		setPicked((list) =>
			list.some((m) => m.id === move.id) ? list.filter((m) => m.id !== move.id) : [...list, move],
		);

	return (
		<Dialog open onClose={onClose} title={t("coach.playbook.pickTitle")} maxWidth="max-w-3xl">
			<div className="flex flex-col gap-4">
				<label className="sr-only" htmlFor="pick-moves-q">
					{t("coach.moves.search")}
				</label>
				<input
					id="pick-moves-q"
					type="search"
					value={query}
					onChange={(e) => setQuery(e.target.value)}
					placeholder={t("coach.moves.searchPlaceholder")}
					className="min-h-11 w-full rounded-lg border border-outline bg-surface px-3 text-base"
				/>
				{error && <Alert>{error}</Alert>}
				{items.length === 0 && !error ? (
					<EmptyState variant="section" message={t("coach.playbook.pickEmpty")} />
				) : (
					<ul className="grid max-h-[55vh] grid-cols-1 gap-3 overflow-y-auto sm:grid-cols-2">
						{items.map((move) => {
							const on = picked.some((m) => m.id === move.id);
							return (
								<li key={move.id}>
									<label
										className={`flex cursor-pointer flex-col gap-2 rounded-lg p-2 ${
											on ? "outline outline-2 outline-primary" : "border border-outline-variant"
										}`}
									>
										<MoveThumb move={move} />
										<span className="flex items-center gap-2 text-sm font-semibold">
											<input
												type="checkbox"
												checked={on}
												onChange={() => toggle(move)}
												className="size-5 accent-primary"
											/>
											{move.title}
										</span>
									</label>
								</li>
							);
						})}
					</ul>
				)}
			</div>
			<DialogFooter>
				<Button variant="outline" onClick={onClose}>
					{t("common.cancel")}
				</Button>
				<Button disabled={picked.length === 0} onClick={() => onAdd(picked)}>
					{t("coach.playbook.pickAdd")}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
