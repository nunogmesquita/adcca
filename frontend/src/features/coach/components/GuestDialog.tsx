import { useEffect, useState } from "react";
import type { GuestCandidate } from "@/api/coachAttendance";
import { Field } from "@/components/form/Field";
import { SearchField } from "@/components/form/SearchField";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { shortName } from "@/utils/shortName";

const NAME_MAX = 100;

type Mode = "club" | "trial";

interface GuestDialogProps {
	/** Club athletes of this sport who are not in the squad, matching the typed name. */
	readonly search: (query: string) => Promise<GuestCandidate[]>;
	/** Everyone chosen, at once: the club athletes ticked and the names of children on trial. */
	readonly onAdd: (guests: readonly GuestCandidate[], trialNames: readonly string[]) => void;
	readonly onClose: () => void;
	/** Children on trial are only for training attendance, so a call-up hides that choice. */
	readonly allowTrial?: boolean;
}

/**
 * Adds people to this training who are not in the squad, as many as needed at once: club athletes,
 * who stay ticked from one search to the next, and children on trial.
 */
export function GuestDialog({ search, onAdd, onClose, allowTrial = true }: GuestDialogProps) {
	const [mode, setMode] = useState<Mode>("club");
	const [query, setQuery] = useState("");
	const [found, setFound] = useState<GuestCandidate[] | null>(null);
	const [picked, setPicked] = useState<readonly GuestCandidate[]>([]);
	const [names, setNames] = useState<readonly string[]>([]);
	const [error, setError] = useState<string | null>(null);

	const debouncedQuery = useDebouncedValue(query);

	useEffect(() => {
		if (mode !== "club") return;
		let cancelled = false;
		search(debouncedQuery)
			.then((list) => {
				if (cancelled) return;
				setFound(list);
				setError(null);
			})
			.catch((err) => {
				if (cancelled) return;
				setFound([]);
				setError(errorMessage(err, t("coach.attendance.errorSearch")));
			});
		return () => {
			cancelled = true;
		};
	}, [mode, debouncedQuery, search]);

	const trialNames = names.map((name) => name.trim()).filter(Boolean);
	const count = picked.length + trialNames.length;
	const isPicked = (id: string) => picked.some((p) => p.athleteId === id);
	const toggle = (candidate: GuestCandidate) =>
		setPicked(
			isPicked(candidate.athleteId)
				? picked.filter((p) => p.athleteId !== candidate.athleteId)
				: [...picked, candidate],
		);
	// Those already ticked stay on the list when the search no longer finds them.
	const listed = [
		...picked.filter((p) => !found?.some((f) => f.athleteId === p.athleteId)),
		...(found ?? []),
	];

	const submit = (e: React.SyntheticEvent) => {
		e.preventDefault();
		if (count === 0) return;
		onAdd(picked, trialNames);
		onClose();
	};

	return (
		<Dialog open onClose={onClose} title={t("coach.attendance.guestTitle")}>
			<form onSubmit={submit} className="space-y-4">
				{allowTrial && (
					<SegmentedControl
						legend={t("coach.attendance.guestTitle")}
						name="guest-mode"
						options={[
							{ value: "club", label: t("coach.attendance.guestTab") },
							{ value: "trial", label: t("coach.attendance.trialTab") },
						]}
						value={mode}
						onChange={setMode}
					/>
				)}

				{error && <Alert>{error}</Alert>}

				{mode === "club" ? (
					<div>
						<p className="mb-3 text-xs text-text-light">{t("coach.attendance.guestHint")}</p>
						<SearchField
							label={t("coach.attendance.guestSearch")}
							showLabel
							value={query}
							onChange={setQuery}
							placeholder={t("coach.attendance.guestSearchPlaceholder")}
						/>
						{found?.length === 0 && !error && (
							<p className="mt-3 text-sm text-text-light">{t("coach.attendance.guestNone")}</p>
						)}
						{listed.length > 0 && (
							<ul className="mt-3 max-h-56 divide-y divide-border overflow-y-auto border border-outline">
								{listed.map((candidate) => (
									<li key={candidate.athleteId}>
										<label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 text-sm text-on-surface transition hover:bg-surface-dim">
											<input
												type="checkbox"
												checked={isPicked(candidate.athleteId)}
												onChange={() => toggle(candidate)}
												className="checkbox-primary h-5 w-5 shrink-0 cursor-pointer"
											/>
											<span className="min-w-0 flex-1 truncate">{shortName(candidate.name)}</span>
											<span className="shrink-0 text-xs text-text-light">
												{candidate.birthYear}
											</span>
										</label>
									</li>
								))}
							</ul>
						)}
					</div>
				) : (
					<div className="space-y-2">
						<p className="text-xs text-text-light">{t("coach.attendance.trialHint")}</p>
						{/* Always one empty field at the end, for the next name. */}
						{[...names, ""].map((name, i) => (
							<Field
								// biome-ignore lint/suspicious/noArrayIndexKey: a name has nothing else to tell it by.
								key={i}
								label={t(i === 0 ? "coach.attendance.trialName" : "coach.attendance.trialNameNext")}
								value={name}
								onChange={(v) =>
									setNames(
										i < names.length ? names.map((n, j) => (j === i ? v : n)) : [...names, v],
									)
								}
								maxLength={NAME_MAX}
							/>
						))}
					</div>
				)}

				<DialogFooter>
					<Button type="button" variant="outline" onClick={onClose}>
						{t("common.cancel")}
					</Button>
					<Button type="submit" disabled={count === 0}>
						{count > 1
							? t("coach.attendance.addConfirmMany", { count: String(count) })
							: t("coach.attendance.addConfirm")}
					</Button>
				</DialogFooter>
			</form>
		</Dialog>
	);
}
