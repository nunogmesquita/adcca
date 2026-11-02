interface StageTrackProps {
	/** The stages in order; each is numbered from zero. */
	readonly stages: readonly string[];
	readonly current: number;
	/** From this stage on the track is shut. */
	readonly lockedFrom?: number;
	readonly label: string;
}

/** Where someone is on a scale of stages. Labels show from tablet up; a phone reads the numbers. */
export function StageTrack({ stages, current, lockedFrom, label }: StageTrackProps) {
	return (
		<ol
			aria-label={label}
			className="grid gap-1"
			style={{ gridTemplateColumns: `repeat(${stages.length}, minmax(0, 1fr))` }}
		>
			{stages.map((name, stage) => {
				const locked = lockedFrom !== undefined && stage >= lockedFrom;
				const here = stage === current;
				let tone = "bg-surface-dim text-text-light";
				if (stage < current) tone = "bg-primary/15 text-primary";
				if (here) tone = "bg-primary text-white";
				return (
					<li key={name} aria-current={here ? "step" : undefined} className="min-w-0">
						<span
							className={`flex h-9 items-center justify-center rounded text-sm font-semibold ${tone}`}
						>
							{locked ? (
								<>
									<span className="material-symbols-outlined text-[16px]" aria-hidden="true">
										lock
									</span>
									<span className="sr-only">{stage}</span>
								</>
							) : (
								stage
							)}
						</span>
						<span className="mt-1 hidden text-[11px] leading-tight text-text-light md:block">
							{name}
						</span>
						<span className="sr-only md:hidden">{name}</span>
					</li>
				);
			})}
		</ol>
	);
}
