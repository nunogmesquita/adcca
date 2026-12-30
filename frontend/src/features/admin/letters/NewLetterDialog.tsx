import { useState } from "react";
import { createLetter, type Letter, type LetterTemplate } from "@/api/letters";
import { ChoiceCards } from "@/components/form";
import { FormDialog } from "@/components/ui";
import { t } from "@/i18n";

const BLANK = "blank";

interface NewLetterDialogProps {
	templates: readonly LetterTemplate[];
	/** Preselects a template, e.g. after "Usar modelo". */
	initialTemplateId?: string | null;
	onClose: () => void;
	onCreated: (letter: Letter) => void;
}

/** Starts a draft: in blank, or with a copy of a template's content. */
export function NewLetterDialog({
	templates,
	initialTemplateId = null,
	onClose,
	onCreated,
}: Readonly<NewLetterDialogProps>) {
	const [choice, setChoice] = useState<string>(initialTemplateId ?? BLANK);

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

	return (
		<FormDialog
			title={t("admin.letters.newDialog.title")}
			description={t("admin.letters.newDialog.description")}
			submitLabel={t("admin.letters.newDialog.continue")}
			onSubmit={async () => onCreated(await createLetter(choice === BLANK ? null : choice))}
			onClose={onClose}
		>
			<ChoiceCards
				name="new-letter-start"
				legend={t("admin.letters.newDialog.legend")}
				options={options}
				value={choice}
				onChange={setChoice}
			/>
		</FormDialog>
	);
}
