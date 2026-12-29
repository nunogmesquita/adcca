import { useState } from "react";
import { createLetter, type Letter, type LetterTemplate } from "@/api/letters";
import { ChoiceCards } from "@/components/form";
import { Alert, Button, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";

const BLANK = "blank";

interface NewLetterDialogProps {
	open: boolean;
	templates: readonly LetterTemplate[];
	/** Preselects a template, e.g. after "Usar modelo". */
	initialTemplateId?: string | null;
	onClose: () => void;
	onCreated: (letter: Letter) => void;
}

/** Starts a draft: in blank, or with a copy of a template's content. */
export function NewLetterDialog({
	open,
	templates,
	initialTemplateId = null,
	onClose,
	onCreated,
}: Readonly<NewLetterDialogProps>) {
	const [choice, setChoice] = useState<string>(initialTemplateId ?? BLANK);
	const [creating, setCreating] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const options = [
		{
			value: BLANK,
			label: t("admin.letters.newDialog.blank"),
			description: t("admin.letters.newDialog.blankDescription"),
			icon: "draft",
		},
		...templates.map((template) => ({
			value: template.id,
			label: template.name,
			description:
				template.content.fields.length > 0
					? t("admin.letters.newDialog.fieldsPrefix", {
							fields: template.content.fields.map((f) => f.label).join(", "),
						})
					: (template.description ?? t("admin.letters.newDialog.noFields")),
			icon: "description",
		})),
	];

	async function handleContinue() {
		setCreating(true);
		setError(null);
		try {
			onCreated(await createLetter(choice === BLANK ? null : choice));
		} catch (err) {
			setError(errorMessage(err, t("admin.letters.newDialog.error")));
		} finally {
			setCreating(false);
		}
	}

	return (
		<Dialog
			open={open}
			onClose={onClose}
			title={t("admin.letters.newDialog.title")}
			description={t("admin.letters.newDialog.description")}
		>
			<ChoiceCards
				name="new-letter-start"
				legend={t("admin.letters.newDialog.legend")}
				options={options}
				value={choice}
				onChange={setChoice}
			/>
			{error && <Alert className="mt-4">{error}</Alert>}
			<DialogFooter>
				<Button variant="secondary" onClick={onClose}>
					{t("common.cancel")}
				</Button>
				<Button onClick={handleContinue} loading={creating}>
					{t("admin.letters.newDialog.continue")}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
