import { feriasTexts as t } from "../feriasDesportivas.texts";

interface StepChildTypeProps {
	onSelectExisting: () => void;
	onSelectNew: () => void;
	onBack: () => void;
}

export function StepChildType({
	onSelectExisting,
	onSelectNew,
	onBack,
}: Readonly<StepChildTypeProps>) {
	return (
		<div className="space-y-4">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">{t.stepChildType.title}</h2>
			<p className="text-sm text-text-light">{t.stepChildType.subtitle}</p>
			<div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
				<button
					type="button"
					onClick={onSelectExisting}
					className="rounded-xl border-2 border-primary bg-white p-6 text-left transition hover:bg-primary/5 cursor-pointer"
				>
					<div className="text-2xl">⚽</div>
					<h3 className="mt-2 font-heading text-lg font-semibold text-primary">
						{t.stepChildType.existingAthlete}
					</h3>
					<p className="mt-1 text-xs text-text-light">{t.stepChildType.existingAthleteDesc}</p>
				</button>
				<button
					type="button"
					onClick={onSelectNew}
					className="rounded-xl border-2 border-primary bg-white p-6 text-left transition hover:bg-primary/5 cursor-pointer"
				>
					<div className="text-2xl">👶</div>
					<h3 className="mt-2 font-heading text-lg font-semibold text-primary">
						{t.stepChildType.newChild}
					</h3>
					<p className="mt-1 text-xs text-text-light">{t.stepChildType.newChildDesc}</p>
				</button>
			</div>
			<div className="pt-4">
				<button
					type="button"
					onClick={onBack}
					className="text-sm font-medium text-text-light hover:text-text cursor-pointer"
				>
					{t.navigation.back}
				</button>
			</div>
		</div>
	);
}
