import { useState } from "react";
import { requestEmailChange } from "@/api/parentPortal";
import { FormField } from "@/components/form";
import { FormDialog } from "@/components/ui";
import { t } from "@/i18n";
import { PortalField } from "./PortalField";

/** Asks the club to change the sign-in email; the current one keeps working until it does. */
export function EmailChangeDialog({
	onClose,
	onSent,
}: Readonly<{ onClose: () => void; onSent: () => void }>) {
	const [email, setEmail] = useState("");
	const [note, setNote] = useState("");

	return (
		<FormDialog
			title={t("parent.email.dialogTitle")}
			description={t("parent.email.dialogText")}
			submitLabel={t("parent.email.send")}
			submitDisabled={!email.trim()}
			onSubmit={async () => {
				await requestEmailChange(email.trim(), note.trim());
				onSent();
			}}
			onClose={onClose}
		>
			<PortalField
				label={t("parent.email.newEmail")}
				value={email}
				onChange={setEmail}
				type="email"
				inputMode="email"
				autoComplete="email"
				optional={false}
			/>
			<FormField label={t("parent.email.note")} optional>
				{(control) => (
					<textarea
						{...control}
						value={note}
						maxLength={500}
						rows={3}
						onChange={(e) => setNote(e.target.value)}
						className="form-input"
					/>
				)}
			</FormField>
		</FormDialog>
	);
}
