import { useNavigate } from "react-router-dom";
import { enrollmentTexts as t } from "../enrollment.texts";

export function StepType() {
	const navigate = useNavigate();

	return (
		<div className="space-y-4">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">{t.stepType.title}</h2>
			<p className="text-sm text-text-light">{t.stepType.subtitle}</p>

			<div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
				<EnrollmentCard
					emoji="📝"
					title={t.stepType.newEnrollment}
					description={t.stepType.newEnrollmentDesc}
					onClick={() => navigate("/inscricoes/novo")}
				/>
				<EnrollmentCard
					emoji="🔄"
					title={t.stepType.renewal}
					description={t.stepType.renewalDesc}
					onClick={() => navigate("/inscricoes/renovacao")}
				/>
				<EnrollmentCard
					emoji="☀️"
					title="Férias Desportivas"
					description="Inscrição nas atividades de férias (julho/setembro)"
					onClick={() => navigate("/inscricoes/ferias-desportivas")}
				/>
				<EnrollmentCard
					emoji="🏕️"
					title="Colónias de Férias"
					description="Inscrição nas colónias de férias da ADCCA"
					onClick={() => navigate("/inscricoes/colonias")}
				/>
				<EnrollmentCard
					emoji="👕"
					title="Equipamentos"
					description="Encomenda de equipamentos e material desportivo"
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
