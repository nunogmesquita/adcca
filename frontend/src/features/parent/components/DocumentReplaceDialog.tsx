import { useState } from "react";
import { replacePortalDocument } from "@/api/parentPortal";
import { FormField } from "@/components/form";
import { Alert, Button, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { PortalField } from "./PortalField";
import { useSaveState } from "./useSaveState";

interface DocumentReplaceDialogProps {
	athleteId: string;
	childName: string;
	docType: "PHOTO" | "CITIZEN_CARD";
	onClose: () => void;
	onSaved: () => void;
}

/** Sends a new photo or Cartão de Cidadão; a new card also needs its expiry date. */
export function DocumentReplaceDialog({
	athleteId,
	childName,
	docType,
	onClose,
	onSaved,
}: Readonly<DocumentReplaceDialogProps>) {
	const [file, setFile] = useState<File | null>(null);
	const [validity, setValidity] = useState("");
	const save = useSaveState();
	const isCard = docType === "CITIZEN_CARD";
	const ready = file !== null && (!isCard || validity >= todayIso());
	const name = childName.split(" ")[0] ?? childName;

	return (
		<Dialog
			open
			onClose={onClose}
			title={isCard ? t("parent.docs.ccTitle", { name }) : t("parent.docs.photoTitle", { name })}
			description={t("parent.docs.replaces")}
		>
			<form
				className="space-y-4"
				onSubmit={async (e) => {
					e.preventDefault();
					if (!file) return;
					const ok = await save.run(() =>
						replacePortalDocument(athleteId, docType, file, isCard ? validity : undefined),
					);
					if (ok) onSaved();
				}}
			>
				<FormField label={t("parent.docs.file")} hint={t("parent.docs.fileHint")} optional={false}>
					{(control) => (
						<input
							{...control}
							type="file"
							accept={isCard ? "image/jpeg,image/png,application/pdf" : "image/jpeg,image/png"}
							onChange={(e) => setFile(e.target.files?.[0] ?? null)}
							className="form-input"
						/>
					)}
				</FormField>
				{isCard && (
					<PortalField
						label={t("parent.docs.ccValidity")}
						value={validity}
						onChange={setValidity}
						type="date"
						optional={false}
					/>
				)}
				{save.error && <Alert>{save.error}</Alert>}
				<DialogFooter>
					<Button variant="outline" type="button" onClick={onClose}>
						{t("parent.edit.cancel")}
					</Button>
					<Button
						type="submit"
						loading={save.busy}
						loadingText={t("parent.docs.sending")}
						disabled={!ready}
					>
						{t("parent.docs.send")}
					</Button>
				</DialogFooter>
			</form>
		</Dialog>
	);
}
