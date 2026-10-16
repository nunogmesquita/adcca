import { useState } from "react";
import { Field } from "@/components/form/Field";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";

interface TrainingPeriodFormProps {
	readonly initialStart: string;
	readonly initialEnd: string;
	/** What the primary button does, e.g. "Gerar treinos" the first time. */
	readonly submitLabel: string;
	/** Runs when the dates are valid; a rejection is shown under the fields. */
	readonly onSubmit: (period: { start: string; end: string }) => Promise<void>;
}

/** The first and last day of a team's training season. */
export function TrainingPeriodForm({
	initialStart,
	initialEnd,
	submitLabel,
	onSubmit,
}: TrainingPeriodFormProps) {
	const [start, setStart] = useState(initialStart);
	const [end, setEnd] = useState(initialEnd);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const invalid = start === "" || end === "" || end < start;

	const submit = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		if (invalid) return;
		setBusy(true);
		setError(null);
		try {
			await onSubmit({ start, end });
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.calendar.errorSave"));
		} finally {
			setBusy(false);
		}
	};

	return (
		<form onSubmit={submit} className="space-y-3">
			{error && <Alert>{error}</Alert>}
			<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
				<Field
					label={t("coach.calendar.setupStart")}
					type="date"
					value={start}
					onChange={setStart}
					required
				/>
				<Field
					label={t("coach.calendar.setupEnd")}
					type="date"
					value={end}
					onChange={setEnd}
					min={start}
					required
				/>
			</div>
			{end !== "" && end < start && (
				<p role="alert" className="text-xs text-status-danger-text">
					{t("coach.calendar.eventEndBeforeStart")}
				</p>
			)}
			<Button
				type="submit"
				loading={busy}
				loadingText={t("coach.calendar.setupGenerating")}
				disabled={busy || invalid}
			>
				{submitLabel}
			</Button>
		</form>
	);
}
