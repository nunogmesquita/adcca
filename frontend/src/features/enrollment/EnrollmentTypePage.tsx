import { FormPageHeader } from "@/components/form";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { usePageMeta } from "@/hooks/usePageMeta";
import { t } from "@/i18n";
import { StepType } from "./steps/StepType";

export function EnrollmentTypePage() {
	usePageMeta({ title: t("enrollment.pageTitle") });
	const { season } = useActiveSeason();
	return (
		<div>
			<FormPageHeader
				title={t("enrollment.pageTitle")}
				subtitle={season ? t("enrollment.season", { season }) : null}
			/>

			<div className="container py-10">
				<StepType />
			</div>
		</div>
	);
}
