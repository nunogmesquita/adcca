import { t } from "@/i18n";

/** "Editar dados pessoais": what a section's Editar button and the dialog it opens are called. */
export function editTitle(section: string): string {
	return t("common.editSection", { section: section.toLowerCase() });
}
