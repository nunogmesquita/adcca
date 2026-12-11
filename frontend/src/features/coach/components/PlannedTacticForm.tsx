import { type FormEvent, useEffect, useState } from "react";
import { SelectField } from "@/components/form/SelectField";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";

interface PlannedTacticFormProps {
	/** The tactic saved for the game; null falls back to the team's first. */
	readonly value: string | null;
	/** The tactics the team plays. */
	readonly tactics: readonly string[];
	readonly readOnly?: boolean;
	readonly onSave: (plannedTactic: string | null) => Promise<void>;
}

/** "Tática prevista": the tactic a game starts with, which the live game and its stats start from. */
export function PlannedTacticForm({ value, tactics, readOnly, onSave }: PlannedTacticFormProps) {
	const [tactic, setTactic] = useState(value ?? "");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		setTactic(value ?? "");
	}, [value]);

	const submit = async (event: FormEvent) => {
		event.preventDefault();
		setBusy(true);
		setError(null);
		try {
			await onSave(tactic || null);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.yearPlan.errorSave"));
		} finally {
			setBusy(false);
		}
	};

	return (
		<form onSubmit={submit} className="space-y-3 border border-border bg-surface p-3.5">
			{error && <Alert>{error}</Alert>}
			<SelectField
				label={t("coach.yearPlan.plannedTactic")}
				value={tactic}
				nullable
				nullLabel="—"
				disabled={readOnly}
				options={tactics.map((option) => ({ value: option, label: option }))}
				onChange={setTactic}
			/>
			{!readOnly && (
				<Button type="submit" variant="outline" size="sm" disabled={busy}>
					{t("coach.yearPlan.saveTactic")}
				</Button>
			)}
		</form>
	);
}
