import { useState } from "react";
import { addCoGuardian, type CoGuardianTarget } from "@/api/coGuardians";
import type { ParentSearchResult } from "@/api/parents";
import { ParentTypeahead } from "@/components/form";
import { ChipGroup, FormDialog } from "@/components/ui";
import {
	EMPTY_NEW_PARENT,
	isNewParentValid,
	type NewParentDraft,
	NewParentFields,
	toCreateParent,
} from "@/features/admin/shared/NewParentFields";
import { t } from "@/i18n";

interface AddCoGuardianDialogProps {
	athleteId: string;
	/** The main guardian, who cannot also be a co-guardian. */
	mainParentId: string;
	onClose: () => void;
	onAdded: () => void;
}

type Mode = "existing" | "create";

/** Lets another person follow the athlete in the portal: an existing guardian or someone new. */
export function AddCoGuardianDialog({
	athleteId,
	mainParentId,
	onClose,
	onAdded,
}: Readonly<AddCoGuardianDialogProps>) {
	const [mode, setMode] = useState<Mode>("existing");
	const [picked, setPicked] = useState<ParentSearchResult | null>(null);
	const [draft, setDraft] = useState<NewParentDraft>(EMPTY_NEW_PARENT);

	const ready =
		mode === "existing" ? picked !== null && picked.id !== mainParentId : isNewParentValid(draft);

	function target(): CoGuardianTarget {
		if (mode === "existing" && picked) return { parentId: picked.id };
		return { newParent: toCreateParent(draft) };
	}

	return (
		<FormDialog
			title={t("admin.athletes.coGuardians.addTitle")}
			submitLabel={t("admin.athletes.coGuardians.confirmAdd")}
			submitDisabled={!ready}
			onSubmit={async () => {
				await addCoGuardian(athleteId, target());
				onAdded();
			}}
			onClose={onClose}
		>
			<ChipGroup
				legend={t("admin.athletes.coGuardians.addTitle")}
				hideLegend
				name="co-guardian-mode"
				fill
				options={[
					{ value: "existing", label: t("admin.athletes.coGuardians.existing") },
					{ value: "create", label: t("admin.athletes.coGuardians.create") },
				]}
				value={mode}
				onChange={setMode}
			/>
			{mode === "existing" ? (
				<ParentTypeahead value={picked} onSelect={setPicked} onClear={() => setPicked(null)} />
			) : (
				<NewParentFields value={draft} onChange={setDraft} />
			)}
			<p className="text-sm text-text-light">{t("admin.athletes.coGuardians.addExplain")}</p>
		</FormDialog>
	);
}
