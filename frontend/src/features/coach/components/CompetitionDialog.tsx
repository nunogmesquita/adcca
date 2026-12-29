import { useState } from "react";
import type { CompetitionInput, CompetitionKind, TeamCompetition } from "@/api/coachTeams";
import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { EditDialog } from "@/components/ui";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";

const KINDS: readonly CompetitionKind[] = ["LEAGUE", "CUP"];

interface CompetitionDialogProps {
	/** The entry being edited, or null for a new one. */
	readonly entry: TeamCompetition | null;
	/** Saves it; a rejection is shown here and the dialog stays open. */
	readonly onSave: (input: CompetitionInput) => Promise<void>;
	readonly onClose: () => void;
}

const isHttps = (v: string) => v.trim() === "" || v.trim().startsWith("https://");
const isPosition = (v: string) => v.trim() === "" || /^[1-9]\d*$/.test(v.trim());

/** One competition of the team's season: a phase of a league, or a cup. */
export function CompetitionDialog({ entry, onSave, onClose }: CompetitionDialogProps) {
	const [name, setName] = useState(entry?.name ?? "");
	const [phase, setPhase] = useState(entry?.phase ?? "");
	const [kind, setKind] = useState<CompetitionKind>(entry?.kind ?? "LEAGUE");
	const [resultsUrl, setResultsUrl] = useState(entry?.resultsUrl ?? "");
	const [position, setPosition] = useState(entry?.position?.toString() ?? "");
	const [error, setError] = useState<string | null>(null);

	const input: CompetitionInput = {
		name: name.trim(),
		phase: phase.trim() || null,
		kind,
		resultsUrl: resultsUrl.trim() || null,
		position: kind === "LEAGUE" && position.trim() !== "" ? Number(position.trim()) : null,
	};
	const dirty =
		input.name !== (entry?.name ?? "") ||
		input.phase !== (entry?.phase ?? null) ||
		input.kind !== (entry?.kind ?? "LEAGUE") ||
		input.resultsUrl !== (entry?.resultsUrl ?? null) ||
		input.position !== (entry?.position ?? null);

	const save = async () => {
		if (input.name === "") {
			setError(t("coach.competition.nameRequired"));
			return false;
		}
		if (!isHttps(resultsUrl)) {
			setError(t("coach.competition.resultsUrlInvalid"));
			return false;
		}
		if (kind === "LEAGUE" && !isPosition(position)) {
			setError(t("coach.competition.positionInvalid"));
			return false;
		}
		setError(null);
		try {
			await onSave(input);
			return true;
		} catch (err) {
			setError(errorMessage(err, t("coach.competition.errorSave")));
			return false;
		}
	};

	return (
		<EditDialog
			open
			title={t(entry ? "coach.competition.editTitle" : "coach.competition.createTitle")}
			dirty={dirty}
			onSave={save}
			onClose={onClose}
			error={error}
		>
			<div className="space-y-3">
				<SelectField
					label={t("coach.competition.kind")}
					value={kind}
					onChange={(v) => setKind(v as CompetitionKind)}
					options={KINDS.map((k) => ({ value: k, label: t(`coach.competition.kind${k}`) }))}
				/>
				<Field
					label={t("coach.competition.name")}
					value={name}
					onChange={setName}
					required
					maxLength={255}
					placeholder={t("coach.competition.namePlaceholder")}
				/>
				<Field
					label={t("coach.competition.phase")}
					value={phase}
					onChange={setPhase}
					maxLength={60}
					placeholder={t("coach.competition.phasePlaceholder")}
					hint={t("coach.competition.phaseHint")}
				/>
				<Field
					label={t("coach.competition.resultsUrl")}
					type="url"
					value={resultsUrl}
					onChange={setResultsUrl}
					maxLength={500}
					placeholder="https://"
					hint={t("coach.competition.resultsUrlHint")}
					validate={isHttps}
					errorMessage={t("coach.competition.resultsUrlInvalid")}
				/>
				{kind === "LEAGUE" && (
					<Field
						label={t("coach.competition.position")}
						value={position}
						onChange={setPosition}
						inputMode="numeric"
						digitsOnly
						maxLength={3}
						hint={t("coach.competition.positionHint")}
						validate={isPosition}
						errorMessage={t("coach.competition.positionInvalid")}
					/>
				)}
			</div>
		</EditDialog>
	);
}
