import { useState } from "react";
import type { MetricInput } from "@/api/coachPhysical";
import { CheckboxField } from "@/components/form/CheckboxField";
import { Field } from "@/components/form/Field";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";

interface MetricDialogProps {
	readonly onSave: (input: MetricInput) => Promise<void>;
	readonly onClose: () => void;
}

/** Adds a test to the club's list: a name, a unit and which direction is better. */
export function MetricDialog({ onSave, onClose }: MetricDialogProps) {
	const [name, setName] = useState("");
	const [unit, setUnit] = useState("");
	const [higher, setHigher] = useState(true);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const submit = async () => {
		setBusy(true);
		setError(null);
		try {
			await onSave({ name: name.trim(), unit: unit.trim() || null, higherIsBetter: higher });
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.physical.metric.error"));
			setBusy(false);
		}
	};

	return (
		<Dialog open onClose={onClose} maxWidth="max-w-md" title={t("coach.physical.metric.title")}>
			<form
				onSubmit={(e) => {
					e.preventDefault();
					if (name.trim()) void submit();
				}}
				className="space-y-4"
			>
				<p className="text-sm text-text-light">{t("coach.physical.metric.hint")}</p>
				{error && <Alert>{error}</Alert>}
				<Field
					label={t("coach.physical.metric.name")}
					value={name}
					required
					maxLength={80}
					onChange={setName}
				/>
				<Field
					label={t("coach.physical.metric.unit")}
					value={unit}
					maxLength={20}
					onChange={setUnit}
				/>
				<CheckboxField
					label={t("coach.physical.metric.higher")}
					checked={higher}
					onChange={setHigher}
				/>
				<DialogFooter>
					<Button type="button" variant="outline" onClick={onClose} disabled={busy}>
						{t("confirmDialog.cancel")}
					</Button>
					<Button
						type="submit"
						loading={busy}
						loadingText={t("coach.library.saving")}
						disabled={busy || !name.trim()}
					>
						{t("coach.physical.metric.save")}
					</Button>
				</DialogFooter>
			</form>
		</Dialog>
	);
}
