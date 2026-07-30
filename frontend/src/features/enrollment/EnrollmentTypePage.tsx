import { t } from "@/i18n";
import { StepType } from "./steps/StepType";

export function EnrollmentTypePage() {
	return (
		<div>
			<section className="bg-primary py-10 text-center">
				<div className="container">
					<h1 className="font-display text-5xl font-semibold text-white">
						{t("enrollment.pageTitle")}
					</h1>
					<p className="mt-1 text-sm text-white/85">{t("enrollment.season")}</p>
				</div>
			</section>

			<div className="container max-w-2xl py-10">
				<StepType />
			</div>
		</div>
	);
}
