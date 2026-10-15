import { FormPageHeader } from "@/components/form";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { t } from "@/i18n";
import { StepType } from "./steps/StepType";

export function EnrollmentTypePage() {
	const { season } = useActiveSeason();
	return (
		<div>
			<FormPageHeader
				title={t("enrollment.pageTitle")}
				subtitle={season ? t("enrollment.season", { season }) : null}
			/>

			<div className="container max-w-2xl py-10">
				<StepType />
			</div>
		</div>
	);
}
