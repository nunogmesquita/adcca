import { useNavigate } from "react-router-dom";
import { enrollmentTexts as t } from "../enrollment.texts";

export function StepType() {
	const navigate = useNavigate();

	return (
		<div className="space-y-4">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">{t.stepType.title}</h2>
			<p className="text-sm text-text-light">{t.stepType.subtitle}</p>
			<div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
				<button
					type="button"
					onClick={() => navigate("/inscricoes/novo")}
					className="rounded-xl border-2 border-primary bg-white p-6 text-left transition hover:bg-primary/5 cursor-pointer"
				>
					<div className="text-2xl">📝</div>
					<h3 className="mt-2 font-heading text-lg font-semibold text-primary">
						{t.stepType.newEnrollment}
					</h3>
					<p className="mt-1 text-xs text-text-light">{t.stepType.newEnrollmentDesc}</p>
				</button>
				<button
					type="button"
					onClick={() => navigate("/inscricoes/renovacao")}
					className="rounded-xl border-2 border-primary bg-white p-6 text-left transition hover:bg-primary/5 cursor-pointer"
				>
					<div className="text-2xl">🔄</div>
					<h3 className="mt-2 font-heading text-lg font-semibold text-primary">
						{t.stepType.renewal}
					</h3>
					<p className="mt-1 text-xs text-text-light">{t.stepType.renewalDesc}</p>
				</button>
			</div>
		</div>
	);
}
