import type { LetterTemplate } from "@/api/letters";
import { Button, ButtonLink, EmptyState } from "@/components/ui";
import { t } from "@/i18n";

interface LetterTemplateCardsProps {
	templates: readonly LetterTemplate[];
	onUse: (template: LetterTemplate) => void;
}

/** The Modelos tab: one card per template, to start a document from it or to edit it. */
export function LetterTemplateCards({ templates, onUse }: Readonly<LetterTemplateCardsProps>) {
	if (templates.length === 0) {
		return <EmptyState message={t("admin.letters.templates.emptyState")} className="mt-6" />;
	}
	return (
		<div className="mt-6 space-y-4">
			<p className="text-sm text-text-light">{t("admin.letters.templates.intro")}</p>
			<ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
				{templates.map((template) => (
					<li
						key={template.id}
						className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-5"
					>
						<h2 className="text-base font-semibold text-on-surface">{template.name}</h2>
						{template.description && (
							<p className="text-sm text-on-surface-variant">{template.description}</p>
						)}
						<ul
							className="flex flex-wrap gap-1.5"
							aria-label={t("admin.letters.templateEditor.fieldsSection")}
						>
							{template.content.fields.length === 0 ? (
								<li className="text-xs text-text-light">{t("admin.letters.templates.noFields")}</li>
							) : (
								template.content.fields.map((field) => (
									<li
										key={field.key}
										className="rounded-full bg-status-info-bg px-2 py-0.5 text-xs text-status-info-text"
									>
										{field.label}
									</li>
								))
							)}
						</ul>
						<div className="mt-auto flex gap-2 pt-1">
							<Button className="flex-1" onClick={() => onUse(template)}>
								{t("admin.letters.templates.use")}
							</Button>
							<ButtonLink variant="secondary" to={`/admin/oficios/modelos/${template.id}`}>
								{t("admin.letters.templates.edit")}
							</ButtonLink>
						</div>
					</li>
				))}
			</ul>
		</div>
	);
}
