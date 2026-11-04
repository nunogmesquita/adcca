import { useState } from "react";
import { requestEmailChange } from "@/api/parentPortal";
import { FormField } from "@/components/form";
import { Alert, Button, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";
import { PortalField } from "./PortalField";
import { useSaveState } from "./useSaveState";

/** Asks the club to change the sign-in email; the current one keeps working until it does. */
export function EmailChangeDialog({
	onClose,
	onSent,
}: Readonly<{ onClose: () => void; onSent: () => void }>) {
	const [email, setEmail] = useState("");
	const [note, setNote] = useState("");
	const save = useSaveState();

	return (
		<Dialog
			open
			onClose={onClose}
			title={t("parent.email.dialogTitle")}
			description={t("parent.email.dialogText")}
		>
			<form
				className="space-y-4"
				onSubmit={async (e) => {
					e.preventDefault();
					if (await save.run(() => requestEmailChange(email.trim(), note.trim()))) onSent();
				}}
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
				{save.error && <Alert>{save.error}</Alert>}
				<DialogFooter>
					<Button variant="outline" type="button" onClick={onClose}>
						{t("parent.edit.cancel")}
					</Button>
					<Button type="submit" loading={save.busy} disabled={!email.trim()}>
						{t("parent.email.send")}
					</Button>
				</DialogFooter>
			</form>
		</Dialog>
	);
}
