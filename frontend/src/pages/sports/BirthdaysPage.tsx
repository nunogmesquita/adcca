import { ContactForm } from "@/components/ContactForm";
import { PageHero } from "@/components/ui";
import { ProgramOverview } from "@/features/programs/ProgramOverview";
import { pt, t } from "@/i18n";

export function BirthdaysPage() {
	return (
		<div>
			<PageHero
				image="/images/adcca/adcca7.jpeg"
				title={t("pages.birthdays.title")}
				subtitle={t("pages.birthdays.subtitle")}
			/>
			<ProgramOverview
				paragraphs={pt.pages.birthdays.description}
				highlights={{
					title: t("pages.birthdays.highlightsTitle"),
					items: pt.pages.birthdays.highlights,
				}}
				outro={pt.pages.birthdays.outro}
			/>
			<ContactForm
				subject={t("pages.birthdays.contactSubject")}
				translationPrefix="pages.birthdays"
				messageRequired
			/>
		</div>
	);
}
