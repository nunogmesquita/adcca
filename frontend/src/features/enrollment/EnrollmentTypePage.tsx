import { PageHero } from "@/components/ui";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { t } from "@/i18n";
import { StepType } from "./steps/StepType";

export function EnrollmentTypePage() {
	const { season } = useActiveSeason();
	return (
		<div>
			<PageHero
				image="/images/adcca/adcca10.jpg"
				title={t("enrollment.pageTitle")}
				subtitle={t("enrollment.season", { season: season ?? "" })}
			/>

			<div className="container max-w-2xl py-10">
				<StepType />
			</div>
		</div>
	);
}
