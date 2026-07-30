import { useNavigate } from "react-router-dom";
import { t } from "@/i18n";

export function StepType() {
	const navigate = useNavigate();

	return (
		<div className="space-y-4">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">
				{t("enrollment.stepType.title")}
			</h2>
			<p className="text-sm text-text-light">{t("enrollment.stepType.subtitle")}</p>

			<div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
				<EnrollmentCard
					emoji="📝"
					title={t("enrollment.stepType.newEnrollment")}
					description={t("enrollment.stepType.newEnrollmentDesc")}
					onClick={() => navigate("/inscricoes/novo")}
				/>
				<EnrollmentCard
					emoji="🔄"
					title={t("enrollment.stepType.renewal")}
					description={t("enrollment.stepType.renewalDesc")}
					onClick={() => navigate("/inscricoes/renovacao")}
				/>
				<EnrollmentCard
					emoji="☀️"
					title={t("enrollment.stepType.feriasTitle")}
					description={t("enrollment.stepType.feriasDesc")}
					onClick={() => navigate("/inscricoes/ferias-desportivas")}
				/>
				<EnrollmentCard
					emoji="🏕️"
					title={t("enrollment.stepType.coloniasTitle")}
					description={t("enrollment.stepType.coloniasDesc")}
					onClick={() => navigate("/inscricoes/colonias")}
				/>
				<EnrollmentCard
					emoji="👕"
					title={t("enrollment.stepType.equipmentTitle")}
					description={t("enrollment.stepType.equipmentDesc")}
					onClick={() => navigate("/inscricoes/equipamentos")}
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
			className="rounded-xl border-2 border-primary bg-white p-6 text-left transition hover:bg-primary/5 cursor-pointer"
		>
			<div className="text-2xl">{emoji}</div>
			<h3 className="mt-2 font-heading text-lg font-semibold text-primary">{title}</h3>
			<p className="mt-1 text-xs text-text-light">{description}</p>
		</button>
	);
}
