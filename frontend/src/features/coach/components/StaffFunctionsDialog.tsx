import { useState } from "react";
import type { StaffFunction, StaffFunctionEntry } from "@/api/coachTeams";
import { StaffFunctionPicker, staffFunctionsProblem } from "@/components/form/StaffFunctionPicker";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";

interface StaffFunctionsDialogProps {
	readonly name: string;
	readonly initial: readonly StaffFunctionEntry[];
	/** For a STAFF person, their roles: the only functions they can be given. */
	readonly options?: readonly StaffFunction[];
	/** Saves the functions; a rejection is shown in the dialog, which stays open. */
	readonly onSave: (functions: StaffFunctionEntry[]) => Promise<void>;
	readonly onClose: () => void;
}

/** Changes which functions one person holds on the team. */
export function StaffFunctionsDialog({
	name,
	initial,
	options,
	onSave,
	onClose,
}: StaffFunctionsDialogProps) {
	const [functions, setFunctions] = useState<StaffFunctionEntry[]>([...initial]);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const problem = staffFunctionsProblem(functions);

	const submit = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		if (problem) return;
		setSaving(true);
		setError(null);
		try {
			await onSave(functions);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.staff.errorSave"));
		} finally {
			setSaving(false);
		}
	};

	return (
		<Dialog
			open
			onClose={onClose}
			title={t("coach.staff.functionsFor", { name })}
			maxWidth="max-w-lg"
		>
			<form onSubmit={submit}>
				{error && <Alert className="mb-3">{error}</Alert>}
				<StaffFunctionPicker value={functions} onChange={setFunctions} options={options} />
				<DialogFooter>
					<Button type="button" variant="outline" onClick={onClose}>
						{t("common.cancel")}
					</Button>
					<Button
						type="submit"
						loading={saving}
						loadingText={t("common.saving")}
						disabled={saving || problem !== null}
					>
						{t("coach.staff.saveFunctions")}
					</Button>
				</DialogFooter>
			</form>
		</Dialog>
	);
}
