import { useState } from "react";
import { Field } from "@/components/form/Field";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";

const NAME_MAX = 120;

interface SaveTemplateDialogProps {
	readonly onSave: (name: string) => Promise<void>;
	readonly onClose: () => void;
}

/** Names the current plan and shares it with the club as a template. */
export function SaveTemplateDialog({ onSave, onClose }: SaveTemplateDialogProps) {
	const [name, setName] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const submit = async () => {
		setBusy(true);
		setError(null);
		try {
			await onSave(name.trim());
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.plan.templates.error"));
			setBusy(false);
		}
	};

	return (
		<Dialog open onClose={onClose} maxWidth="max-w-md" title={t("coach.plan.templates.saveTitle")}>
			<form
				onSubmit={(e) => {
					e.preventDefault();
					if (name.trim()) void submit();
				}}
				className="space-y-4"
			>
				<p className="text-sm text-text-light">{t("coach.plan.templates.saveHint")}</p>
				{error && <Alert>{error}</Alert>}
				<Field
					label={t("coach.plan.templates.name")}
					value={name}
					required
					maxLength={NAME_MAX}
					onChange={setName}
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
						{t("coach.plan.templates.saveAction")}
					</Button>
				</DialogFooter>
			</form>
		</Dialog>
	);
}
