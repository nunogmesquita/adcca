import { Crest } from "@/components/ui/Crest";

interface PlanBandProps {
	readonly team: string;
	readonly title: string;
	readonly detail: string;
}

/** The red band on top of the planning sheets, as on the club's paper plans. */
export function PlanBand({ team, title, detail }: PlanBandProps) {
	return (
		<header className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 bg-primary px-5 py-2.5 font-display text-2xl font-extrabold uppercase leading-none tracking-wide text-white">
			<span className="min-w-0">{team}</span>
			<Crest className="h-14 w-auto" size={56} />
			<span className="min-w-0 text-right">
				{title} <em className="not-italic text-[#ffc299]">{detail}</em>
			</span>
		</header>
	);
}
