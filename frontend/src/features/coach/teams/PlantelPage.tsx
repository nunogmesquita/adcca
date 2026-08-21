import { useTeamContext } from "./TeamContext";

export function PlantelPage() {
	const { teamName } = useTeamContext();

	return (
		<div>
			<h2 className="text-lg font-semibold text-gray-800">Plantel — {teamName}</h2>
			<p className="mt-1 text-sm text-text-light">
				Consulte o plantel e o estado clínico dos atletas.
			</p>

			<div className="mt-6 rounded-xl border border-dashed border-border bg-white p-8 text-center">
				<p className="text-sm text-text-light">A carregar plantel...</p>
			</div>
		</div>
	);
}
