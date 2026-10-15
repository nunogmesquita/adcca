export interface ReviewRow {
	readonly label: string;
	/** Empty values show as a dash. */
	readonly value: string | null | undefined;
}

export interface ReviewSection {
	readonly title: string;
	readonly rows: readonly ReviewRow[];
	/** Takes the visitor back to the step where this was entered. */
	readonly onEdit?: () => void;
}

interface ReviewPanelProps {
	readonly sections: readonly ReviewSection[];
	readonly editLabel: string;
}

/** What the visitor entered, grouped as on the form, so they can check it before submitting. */
export function ReviewPanel({ sections, editLabel }: ReviewPanelProps) {
	return (
		<div className="flex flex-col divide-y divide-outline border border-outline bg-surface">
			{sections.map((section) => (
				<section key={section.title} className="p-5">
					<div className="mb-3 flex items-baseline justify-between gap-4">
						<h3 className="text-headline-sm text-on-surface">{section.title}</h3>
						{section.onEdit && (
							<button
								type="button"
								onClick={section.onEdit}
								className="text-label min-h-11 cursor-pointer text-primary underline-offset-4 hover:underline"
								aria-label={`${editLabel}: ${section.title}`}
							>
								{editLabel}
							</button>
						)}
					</div>
					<dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-[minmax(0,12rem)_1fr]">
						{section.rows.map((row) => (
							<div key={row.label} className="contents">
								<dt className="text-body-sm text-text-muted">{row.label}</dt>
								<dd className="text-body-md text-on-surface [overflow-wrap:anywhere]">
									{row.value?.trim() ? row.value : "—"}
								</dd>
							</div>
						))}
					</dl>
				</section>
			))}
		</div>
	);
}
