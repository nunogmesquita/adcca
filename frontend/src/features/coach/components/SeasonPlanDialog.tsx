import { type FormEvent, useState } from "react";
import type { SeasonPlan, SeasonPlanInput } from "@/api/coachPlan";
import type { CompetitionDetails, TeamCompetition } from "@/api/coachTeams";
import { Field } from "@/components/form/Field";
import { TextAreaField } from "@/components/form/TextAreaField";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";

interface SeasonPlanDialogProps {
	readonly plan: SeasonPlan;
	readonly onSave: (plan: SeasonPlanInput) => Promise<void>;
	/** The team's competition this season, if it has one. */
	readonly competition?: TeamCompetition | null;
	/** Saves the competition: the one place it is set, read by every page of the team. */
	readonly onSaveCompetition?: (details: CompetitionDetails) => Promise<void>;
	readonly onClose: () => void;
}

/** The competition the team plays, when it competes, and what it wants from the year. */
export function SeasonPlanDialog({
	plan,
	competition = null,
	onSave,
	onSaveCompetition,
	onClose,
}: SeasonPlanDialogProps) {
	const [competitiveStart, setStart] = useState(plan.competitiveStart ?? "");
	const [competitiveEnd, setEnd] = useState(plan.competitiveEnd ?? "");
	const [objectives, setObjectives] = useState(plan.objectives ?? "");
	const [questions, setQuestions] = useState(plan.questions ?? "");
	const [competitionName, setCompetitionName] = useState(competition?.competitionName ?? "");
	const [serie, setSerie] = useState(competition?.serie?.toString() ?? "");
	const [resultsUrl, setResultsUrl] = useState(competition?.resultsUrl ?? "");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const submit = async (event: FormEvent) => {
		event.preventDefault();
		const link = resultsUrl.trim();
		if (link !== "" && !link.startsWith("https://")) {
			setError(t("coach.yearPlan.resultsUrlInvalid"));
			return;
		}
		if (competitionName.trim() === "" && (link !== "" || serie.trim() !== "")) {
			setError(t("coach.yearPlan.competitionNameRequired"));
			return;
		}
		setBusy(true);
		setError(null);
		try {
			const details: CompetitionDetails = {
				competitionName: competitionName.trim(),
				serie: serie.trim() === "" ? null : Math.max(0, Number.parseInt(serie, 10) || 0),
				resultsUrl: link === "" ? null : link,
			};
			const changed =
				details.competitionName !== "" &&
				(details.competitionName !== competition?.competitionName ||
					details.serie !== (competition?.serie ?? null) ||
					details.resultsUrl !== (competition?.resultsUrl ?? null));
			if (changed) await onSaveCompetition?.(details);
			await onSave({
				competitiveStart: competitiveStart || null,
				competitiveEnd: competitiveEnd || null,
				objectives,
				questions,
			});
			onClose();
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.yearPlan.errorSave"));
			setBusy(false);
		}
	};

	return (
		<Dialog open onClose={onClose} title={t("coach.yearPlan.seasonTitle")}>
			<form onSubmit={submit} className="space-y-4">
				{error && <Alert>{error}</Alert>}
				<div className="grid grid-cols-2 gap-4">
					<Field
						label={t("coach.yearPlan.competitiveStart")}
						type="date"
						value={competitiveStart}
						onChange={setStart}
					/>
					<Field
						label={t("coach.yearPlan.competitiveEnd")}
						type="date"
						value={competitiveEnd}
						onChange={setEnd}
					/>
				</div>
				{onSaveCompetition && (
					<fieldset className="space-y-3 rounded-lg border border-border p-3">
						<legend className="px-1 text-sm font-semibold text-on-surface">
							{t("coach.yearPlan.competition")}
						</legend>
						<div className="grid grid-cols-[1fr_6rem] gap-3">
							<Field
								label={t("coach.yearPlan.competitionName")}
								value={competitionName}
								onChange={setCompetitionName}
								maxLength={255}
							/>
							<Field
								label={t("coach.competition.serie")}
								type="number"
								value={serie}
								onChange={setSerie}
							/>
						</div>
						<Field
							label={t("coach.yearPlan.resultsUrl")}
							type="url"
							value={resultsUrl}
							onChange={setResultsUrl}
							maxLength={500}
							placeholder="https://"
						/>
						<p className="text-xs text-text-light">{t("coach.yearPlan.resultsUrlHint")}</p>
					</fieldset>
				)}
				<TextAreaField
					label={t("coach.yearPlan.objectives")}
					value={objectives}
					onChange={setObjectives}
					rows={4}
					maxLength={4000}
				/>
				<TextAreaField
					label={t("coach.yearPlan.questions")}
					value={questions}
					onChange={setQuestions}
					rows={4}
					maxLength={4000}
				/>
				<DialogFooter>
					<Button variant="outline" disabled={busy} onClick={onClose}>
						{t("common.cancel")}
					</Button>
					<Button type="submit" disabled={busy}>
						{t("common.save")}
					</Button>
				</DialogFooter>
			</form>
		</Dialog>
	);
}
