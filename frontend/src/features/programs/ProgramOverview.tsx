import type { ReactNode } from "react";
import { CheckList, Section } from "@/components/ui";

interface ProgramOverviewProps {
	/** The description, one string per paragraph. */
	readonly paragraphs: readonly string[];
	/** What the programme includes, shown in a panel beside the text on wide screens. */
	readonly highlights?: { readonly title: string; readonly items: readonly string[] };
	/** Closing paragraph after the description. */
	readonly outro?: string;
	/** Extra content under the highlights, e.g. a link to the schedules. */
	readonly aside?: ReactNode;
}

/** The body of an activity or service page: readable text, with what's included alongside. */
export function ProgramOverview({ paragraphs, highlights, outro, aside }: ProgramOverviewProps) {
	const hasSide = Boolean(highlights || aside);
	return (
		<Section>
			<div className={hasSide ? "grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-16" : ""}>
				<div className={`flex max-w-[68ch] flex-col gap-5 ${hasSide ? "lg:col-span-7" : ""}`}>
					{paragraphs.map((paragraph) => (
						<p key={paragraph} className="text-body-lg text-prose text-on-surface-variant">
							{paragraph}
						</p>
					))}
					{outro && (
						<p className="text-body-lg text-prose font-semibold text-on-surface">{outro}</p>
					)}
				</div>

				{hasSide && (
					<aside className="flex flex-col gap-6 lg:col-span-5">
						{highlights && (
							<div className="border-t-4 border-primary bg-surface-dim p-6">
								<h2 className="text-headline-sm mb-4 text-on-surface">{highlights.title}</h2>
								<CheckList items={highlights.items} className="text-on-surface" />
							</div>
						)}
						{aside}
					</aside>
				)}
			</div>
		</Section>
	);
}
