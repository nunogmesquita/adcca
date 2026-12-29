import { CheckList, Section } from "@/components/ui";

interface ProgramOverviewProps {
	/** The description, one string per paragraph. */
	readonly paragraphs: readonly string[];
	/** What the programme includes, shown in a panel beside the text on wide screens. */
	readonly highlights?: { readonly title: string; readonly items: readonly string[] };
	/** Closing paragraph after the description. */
	readonly outro?: string;
}

/** The body of an activity or service page: readable text, with what's included alongside. */
export function ProgramOverview({ paragraphs, highlights, outro }: ProgramOverviewProps) {
	return (
		<Section>
			<div className={highlights ? "grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-16" : ""}>
				<div className={`flex max-w-[68ch] flex-col gap-5 ${highlights ? "lg:col-span-7" : ""}`}>
					{paragraphs.map((paragraph) => (
						<p key={paragraph} className="text-body-lg text-prose text-on-surface-variant">
							{paragraph}
						</p>
					))}
					{outro && (
						<p className="text-body-lg text-prose font-semibold text-on-surface">{outro}</p>
					)}
				</div>

				{highlights && (
					<aside className="lg:col-span-5">
						<div className="border-t-4 border-primary bg-surface-dim p-6">
							<h2 className="text-headline-sm mb-4 text-on-surface">{highlights.title}</h2>
							<CheckList items={highlights.items} className="text-on-surface" />
						</div>
					</aside>
				)}
			</div>
		</Section>
	);
}
