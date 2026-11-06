import { NextStep, PageHero } from "@/components/ui";
import { ProgramOverview } from "@/features/programs/ProgramOverview";
import { usePageMeta } from "@/hooks/usePageMeta";
import { pt, t } from "@/i18n";

export function HoopiPage() {
	usePageMeta({ title: t("pages.hoopi.title"), description: t("pages.hoopi.subtitle") });
	return (
		<div>
			<PageHero
				image="/images/adcca/adcca2.jpeg"
				title={t("pages.hoopi.title")}
				subtitle={t("pages.hoopi.subtitle")}
			/>
			<ProgramOverview
				paragraphs={pt.pages.hoopi.description}
				highlights={{ title: t("pages.hoopi.activitiesTitle"), items: pt.pages.hoopi.activities }}
				outro={pt.pages.hoopi.outro}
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
