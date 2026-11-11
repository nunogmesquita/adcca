import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";

interface TrainingSetupProps {
	/** The first and last training, as the activity and the season set them. */
	readonly start: string;
	readonly end: string;
	/** Creates the trainings; a rejection is shown under the text. */
	readonly onGenerate: () => Promise<void>;
}

/**
 * The first visit to a team's calendar: the period is not the coach's to set (it follows the
 * activity's start date and ends on 31 July), so there is only the button to create the trainings.
 * Each session can then be kept, changed or removed.
 */
export function TrainingSetup({ start, end, onGenerate }: TrainingSetupProps) {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const generate = async () => {
		setBusy(true);
		setError(null);
		try {
			await onGenerate();
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.calendar.errorSave"));
			setBusy(false);
		}
	};

	return (
		<>
			{error && <Alert>{error}</Alert>}
			<p className="text-sm text-on-surface">
				{t("coach.calendar.setupPeriod", { start: formatDate(start), end: formatDate(end) })}
			</p>
			<Button
				onClick={() => void generate()}
				loading={busy}
				loadingText={t("coach.calendar.setupGenerating")}
			>
				{t("coach.calendar.setupConfirm")}
			</Button>
		</>
	);
}
