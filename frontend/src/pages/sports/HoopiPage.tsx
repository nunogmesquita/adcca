import { NextStep, PageHero } from "@/components/ui";
import { ProgramOverview } from "@/features/programs/ProgramOverview";
import { pt, t } from "@/i18n";

export function HoopiPage() {
	return (
		<div>
			<PageHero
				image="/images/adcca/adcca2.jpeg"
				title={t("pages.hoopi.title")}
				subtitle={t("pages.hoopi.subtitle")}
				label={t("pages.hoopi.heroCategory")}
			/>
			<ProgramOverview
				paragraphs={pt.pages.hoopi.description}
				highlights={{ title: t("pages.hoopi.activitiesTitle"), items: pt.pages.hoopi.activities }}
			/>
			<NextStep
				title={t("pages.hoopi.ctaTitle")}
				description={t("pages.hoopi.ctaDescription")}
				actions={[
					{ label: t("pages.hoopi.ctaBtn"), to: "/inscricoes" },
					{ label: t("pages.hoopi.viewSchedules"), to: "/horarios" },
				]}
			/>
		</div>
	);
}
