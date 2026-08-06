import { PageHero } from "@/components/ui";
import { t } from "@/i18n";
import { StepType } from "./steps/StepType";

export function EnrollmentTypePage() {
	return (
		<div>
			<PageHero
				title={t("enrollment.pageTitle")}
				subtitle={t("enrollment.season")}
				height="short"
			/>

			<div className="container max-w-2xl py-10">
				<StepType />
			</div>
		</div>
	);
}
