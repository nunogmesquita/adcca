import { useState } from "react";
import { createParent, type ParentDetail } from "@/api/parents";
import { FileField, FormSection } from "@/components/form";
import { AdminEntityForm, type SavedWithout } from "@/features/admin/shared/AdminEntityForm";
import { GuardianFields } from "@/features/admin/shared/GuardianFields";
import {
	EMPTY_GUARDIAN,
	guardianProblem,
	guardianRequest,
} from "@/features/admin/shared/personValues";
import { uploadStagedDocuments } from "@/features/admin/shared/uploadStagedDocuments";
import { t } from "@/i18n";

interface CreateParentFormProps {
	onSave: (saved: ParentDetail) => void;
	onCancel: () => void;
}

export function CreateParentForm({ onSave, onCancel }: Readonly<CreateParentFormProps>) {
	const [guardian, setGuardian] = useState(EMPTY_GUARDIAN);
	const [ccFile, setCcFile] = useState<File | undefined>();
	const [savedWithout, setSavedWithout] = useState<SavedWithout | null>(null);

	async function create() {
		const saved = await createParent(guardianRequest(guardian));
		const failed = ccFile
			? await uploadStagedDocuments("PARENT", saved.id, { CITIZEN_CARD: ccFile })
			: [];
		if (failed.length === 0) return onSave(saved);
		setSavedWithout({ files: [t("admin.shared.stagedCc.parent")], open: () => onSave(saved) });
	}

	return (
		<AdminEntityForm
			title={t("admin.parents.form.titleCreate")}
			backLabel={t("admin.parents.form.backToList")}
			onBack={onCancel}
			check={() => guardianProblem(guardian)}
			onSubmit={create}
			submitLabel={t("admin.parents.form.saveCreate")}
			submitError={t("admin.parents.form.errorSave")}
			savedWithout={savedWithout}
			maxWidth="max-w-2xl"
		>
			<FormSection title={t("admin.parents.form.sectionPersonal")}>
				<GuardianFields value={guardian} onChange={setGuardian} />
				<div className="mt-4">
					<FileField
						kind="document"
						label={t("admin.shared.stagedCc.parent")}
						file={ccFile}
						disabled={savedWithout !== null}
						onPick={setCcFile}
						onRemove={() => setCcFile(undefined)}
					/>
				</div>
			</FormSection>
		</AdminEntityForm>
	);
}
