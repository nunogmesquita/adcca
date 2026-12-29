import { useState } from "react";
import type { StaffFunction, StaffFunctionEntry } from "@/api/coachTeams";
import { StaffFunctionPicker, staffFunctionsProblem } from "@/components/form/StaffFunctionPicker";
import { FormDialog } from "@/components/ui/FormDialog";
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

	return (
		<FormDialog
			title={t("coach.staff.functionsFor", { name })}
			submitLabel={t("coach.staff.saveFunctions")}
			submitDisabled={staffFunctionsProblem(functions) !== null}
			onSubmit={() => onSave(functions)}
			onClose={onClose}
		>
			<StaffFunctionPicker value={functions} onChange={setFunctions} options={options} />
		</FormDialog>
	);
}
