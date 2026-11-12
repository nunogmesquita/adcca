import { type FormEvent, useEffect, useState } from "react";
import type { TeamEvent } from "@/api/coachCalendar";
import { SelectField } from "@/components/form/SelectField";
import { EmptyState } from "@/components/ui";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";
import { lisbonParts } from "../calendar/calendarDates";
import { dayTitle } from "./CalendarAgenda";

interface NextGamePanelProps {
	/** Null when the month has no game left. */
	readonly game: TeamEvent | null;
	readonly readOnly?: boolean;
	/** The tactics the team plays; left out below the age that uses them. */
	readonly tactics?: readonly string[];
	readonly onSaveTactic: (plannedTactic: string | null) => Promise<void>;
}

/** "Quando jogamos": day, time and place of the next game, and the tactic it starts with. */
export function NextGamePanel({ game, readOnly, tactics = [], onSaveTactic }: NextGamePanelProps) {
	const details = game?.game;
	const [tactic, setTactic] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		setTactic(details?.plannedTactic ?? "");
	}, [details]);

	if (!game || !details) {
		return <EmptyState variant="section" message={t("coach.yearPlan.noGame")} />;
	}

	const { date, time } = lisbonParts(game.startsAt);
	const place = [details.venue ?? game.location, t(`coach.yearPlan.${details.homeAway}`)]
		.filter(Boolean)
		.join(", ");

	const submit = async (event: FormEvent) => {
		event.preventDefault();
		setBusy(true);
		setError(null);
		try {
			await onSaveTactic(tactic || null);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.yearPlan.errorSave"));
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="space-y-3">
			<section aria-label={t("coach.yearPlan.whenWePlay")} className="flex flex-col gap-0.5">
				<h2 className="bg-primary p-3 font-display text-3xl font-extrabold uppercase leading-none text-white">
					{t("coach.yearPlan.whenWePlay")}
				</h2>
				{[
					["bg-navy", t("coach.yearPlan.day"), dayTitle(date)],
					["bg-navy-light", t("coach.yearPlan.time"), time.replace(":", "h")],
					["bg-navy-light/85", t("coach.yearPlan.place"), place],
				].map(([tone, label, value]) => (
					<p
						key={label}
						className={`px-3 py-2 text-[15px] font-bold leading-tight text-white ${tone}`}
					>
						<small className="block text-xs font-medium text-white/85">{label}</small>
						<span className="first-letter:uppercase">{value}</span>
					</p>
				))}
			</section>
			{tactics.length > 0 && (
				<form onSubmit={submit} className="space-y-3 border border-border bg-surface p-3.5">
					{error && <Alert>{error}</Alert>}
					<SelectField
						label={t("coach.yearPlan.plannedTactic")}
						value={tactic}
						nullable
						nullLabel="—"
						disabled={readOnly}
						options={tactics.map((value) => ({ value, label: value }))}
						onChange={setTactic}
					/>
					{!readOnly && (
						<Button type="submit" variant="outline" size="sm" disabled={busy}>
							{t("coach.yearPlan.saveTactic")}
						</Button>
					)}
				</form>
			)}
		</div>
	);
}
