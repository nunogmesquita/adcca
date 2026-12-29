import { useState } from "react";
import { addCoGuardian, type CoGuardianTarget } from "@/api/coGuardians";
import type { ParentSearchResult } from "@/api/parents";
import { ParentTypeahead } from "@/components/form";
import { Alert, Button, ChipGroup, Dialog, DialogFooter } from "@/components/ui";
import {
	EMPTY_NEW_PARENT,
	isNewParentValid,
	type NewParentDraft,
	NewParentFields,
	toCreateParent,
} from "@/features/admin/shared/NewParentFields";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";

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
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const ready =
		mode === "existing" ? picked !== null && picked.id !== mainParentId : isNewParentValid(draft);

	function target(): CoGuardianTarget {
		if (mode === "existing" && picked) return { parentId: picked.id };
		return { newParent: toCreateParent(draft) };
	}

	async function handleConfirm() {
		setSaving(true);
		setError(null);
		try {
			await addCoGuardian(athleteId, target());
			onAdded();
		} catch (e) {
			setError(errorMessage(e, t("admin.athletes.coGuardians.addError")));
			setSaving(false);
		}
	}

	return (
		<Dialog open onClose={onClose} title={t("admin.athletes.coGuardians.addTitle")}>
			<div className="space-y-4 text-sm text-text-light">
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
				<p>{t("admin.athletes.coGuardians.addExplain")}</p>
				{error && <Alert>{error}</Alert>}
			</div>
			<DialogFooter>
				<Button variant="outline" onClick={onClose} disabled={saving}>
					{t("common.cancel")}
				</Button>
				<Button
					onClick={handleConfirm}
					loading={saving}
					loadingText={t("common.saving")}
					disabled={!ready}
				>
					{t("admin.athletes.coGuardians.confirmAdd")}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
