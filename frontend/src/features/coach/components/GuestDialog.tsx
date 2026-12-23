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
import { shortName } from "@/utils/shortName";

const NAME_MAX = 100;

type Mode = "club" | "trial";

interface GuestDialogProps {
	/** Club athletes of this sport who are not in the squad, matching the typed name. */
	readonly search: (query: string) => Promise<GuestCandidate[]>;
	readonly onAddGuest: (guest: GuestCandidate) => void;
	readonly onAddTrial: (name: string) => void;
	readonly onClose: () => void;
	/** Children on trial are only for training attendance, so a call-up hides that choice. */
	readonly allowTrial?: boolean;
}

/** Adds someone to this training who is not in the squad: a club athlete, or a child on trial. */
export function GuestDialog({
	search,
	onAddGuest,
	onAddTrial,
	onClose,
	allowTrial = true,
}: GuestDialogProps) {
	const [mode, setMode] = useState<Mode>("club");
	const [query, setQuery] = useState("");
	const [found, setFound] = useState<GuestCandidate[] | null>(null);
	const [picked, setPicked] = useState<GuestCandidate | null>(null);
	const [trialName, setTrialName] = useState("");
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
				setError(err instanceof Error ? err.message : t("coach.attendance.errorSearch"));
			});
		return () => {
			cancelled = true;
		};
	}, [mode, debouncedQuery, search]);

	const canAdd = mode === "club" ? picked !== null : trialName.trim() !== "";

	const submit = (e: React.SyntheticEvent) => {
		e.preventDefault();
		if (!canAdd) return;
		if (mode === "club" && picked) onAddGuest(picked);
		else onAddTrial(trialName);
		onClose();
	};

	return (
		<Dialog open onClose={onClose} title={t("coach.attendance.guestTitle")} maxWidth="max-w-lg">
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
							onChange={(v) => {
								setQuery(v);
								setPicked(null);
							}}
							placeholder={t("coach.attendance.guestSearchPlaceholder")}
						/>
						{found?.length === 0 && !error && (
							<p className="mt-3 text-sm text-text-light">{t("coach.attendance.guestNone")}</p>
						)}
						{found && found.length > 0 && (
							<ul className="mt-3 max-h-56 divide-y divide-border overflow-y-auto border border-outline">
								{found.map((candidate) => (
									<li key={candidate.athleteId}>
										<button
											type="button"
											aria-pressed={picked?.athleteId === candidate.athleteId}
											onClick={() => setPicked(candidate)}
											className={`flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-start text-sm transition ${
												picked?.athleteId === candidate.athleteId
													? "bg-navy-fill font-medium text-on-navy-fill"
													: "text-on-surface hover:bg-surface-dim"
											}`}
										>
											<span className="truncate">{shortName(candidate.name)}</span>
											<span className="shrink-0 text-xs opacity-80">{candidate.birthYear}</span>
										</button>
									</li>
								))}
							</ul>
						)}
					</div>
				) : (
					<div className="space-y-2">
						<p className="text-xs text-text-light">{t("coach.attendance.trialHint")}</p>
						<Field
							label={t("coach.attendance.trialName")}
							value={trialName}
							onChange={setTrialName}
							maxLength={NAME_MAX}
						/>
					</div>
				)}

				<DialogFooter>
					<Button type="button" variant="outline" onClick={onClose}>
						{t("common.cancel")}
					</Button>
					<Button type="submit" disabled={!canAdd}>
						{t("coach.attendance.addConfirm")}
					</Button>
				</DialogFooter>
			</form>
		</Dialog>
	);
}
