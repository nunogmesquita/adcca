import { useNavigate } from "react-router";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { t } from "@/i18n";
import { useForwardPreselection } from "../activityPreselection";

export function StepType() {
	const navigate = useNavigate();
	const forward = useForwardPreselection();
	const { season } = useActiveSeason();
	const s = season ?? "";

	return (
		<div className="space-y-4">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">
				{t("enrollment.stepType.title")}
			</h2>
			<p className="text-sm text-text-light">{t("enrollment.stepType.subtitle", { season: s })}</p>

			<div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
				<EnrollmentCard
					emoji="📝"
					title={t("enrollment.stepType.newEnrollment")}
					description={t("enrollment.stepType.newEnrollmentDesc", { season: s })}
					onClick={() => navigate(forward("/inscricoes/novo"))}
				/>
				<EnrollmentCard
					emoji="🔄"
					title={t("enrollment.stepType.renewal")}
					description={t("enrollment.stepType.renewalDesc", { season: s })}
					onClick={() => navigate(forward("/inscricoes/renovacao"))}
				/>
				<EnrollmentCard
					emoji="➕"
					title={t("enrollment.stepType.addActivity")}
					description={t("enrollment.stepType.addActivityDesc", { season: s })}
					onClick={() => navigate(forward("/inscricoes/adicionar"))}
				/>
			</div>
		</div>
	);
}

function EnrollmentCard({
	emoji,
	title,
	description,
	onClick,
}: Readonly<{ emoji: string; title: string; description: string; onClick: () => void }>) {
	return (
		<button
			type="button"
			onClick={onClick}
			className="rounded-xl border-2 border-primary bg-white p-6 text-left transition hover:bg-primary/5 cursor-pointer text-justify"
		>
			<div className="text-2xl">{emoji}</div>
			<h3 className="mt-2 font-heading text-lg font-semibold text-primary">{title}</h3>
			<p className="mt-1 text-xs text-text-light">{description}</p>
		</button>
	);
}
