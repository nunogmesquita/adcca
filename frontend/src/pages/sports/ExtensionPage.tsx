import { NextStep, PageHero } from "@/components/ui";
import { ProgramOverview } from "@/features/programs/ProgramOverview";
import { usePageMeta } from "@/hooks/usePageMeta";
import { pt, t } from "@/i18n";
import { whatsAppUrl } from "@/utils/contactLinks";

export function ExtensionPage() {
	usePageMeta({ title: t("pages.extension.title"), description: t("pages.extension.subtitle") });
	return (
		<div>
			<PageHero
				image="/images/adcca/adcca5.jpeg"
				title={t("pages.extension.title")}
				subtitle={t("pages.extension.subtitle")}
			/>
			<ProgramOverview
				paragraphs={pt.pages.extension.description}
				highlights={{
					title: t("pages.extension.activitiesTitle"),
					items: pt.pages.extension.activities,
				}}
				outro={pt.pages.extension.outro}
			/>
			<NextStep
				title={t("pages.extension.ctaTitle")}
				description={t("pages.extension.ctaDescription")}
				actions={[
					{
						label: t("components.contactForm.whatsApp"),
						to: whatsAppUrl(pt.pages.contacts.phone1, t("pages.extension.whatsAppMessage")),
					},
					{ label: t("navigation.contacts"), to: "/contactos" },
				]}
			/>
		</div>
	);
}
