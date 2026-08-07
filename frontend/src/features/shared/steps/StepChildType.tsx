interface StepChildTypeTexts {
	title: string;
	subtitle: string;
	existingAthlete: string;
	existingAthleteDesc: string;
	newChild: string;
	newChildDesc: string;
}

interface StepChildTypeProps {
	texts: StepChildTypeTexts;
	backLabel?: string;
	onSelectExisting: () => void;
	onSelectNew: () => void;
	onBack?: () => void;
}

export function StepChildType({
	texts,
	backLabel,
	onSelectExisting,
	onSelectNew,
	onBack,
}: Readonly<StepChildTypeProps>) {
	return (
		<div className="space-y-4">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">{texts.title}</h2>
			<p className="text-sm text-text-light">{texts.subtitle}</p>
			<div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
				<button
					type="button"
					onClick={onSelectExisting}
					className="rounded-xl border-2 border-primary bg-white p-6 text-left transition hover:bg-primary/5 cursor-pointer"
				>
					<div className="text-2xl">⚽</div>
					<h3 className="mt-2 font-heading text-lg font-semibold text-primary">
						{texts.existingAthlete}
					</h3>
					<p className="mt-1 text-xs text-text-light">{texts.existingAthleteDesc}</p>
				</button>
				<button
					type="button"
					onClick={onSelectNew}
					className="rounded-xl border-2 border-primary bg-white p-6 text-left transition hover:bg-primary/5 cursor-pointer"
				>
					<div className="text-2xl">👶</div>
					<h3 className="mt-2 font-heading text-lg font-semibold text-primary">{texts.newChild}</h3>
					<p className="mt-1 text-xs text-text-light">{texts.newChildDesc}</p>
				</button>
			</div>
			{onBack && backLabel && (
				<div className="pt-4">
					<button
						type="button"
						onClick={onBack}
						className="text-sm font-medium text-text-light hover:text-text cursor-pointer"
					>
						{backLabel}
					</button>
				</div>
			)}
		</div>
	);
}
