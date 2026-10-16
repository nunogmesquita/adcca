import type { FunctionDoc } from "@/api/coachTeams";
import { Crest } from "@/components/ui/Crest";
import { PrintSheet } from "@/components/ui/PrintSheet";
import { t } from "@/i18n";
import { FunctionsTable } from "./FunctionsTable";

interface FunctionsPosterProps {
	readonly doc: FunctionDoc;
	readonly teamName: string;
	/** Sport and level, e.g. "Futsal · Iniciados". */
	readonly subtitle: string;
}

/**
 * The A4 poster a coach pins in the dressing room: the moments down the side, one column per
 * person with their functions, and each cell's tasks as bullets. Printed in light colours.
 */
export function FunctionsPoster({ doc, teamName, subtitle }: FunctionsPosterProps) {
	const title = t(
		doc.kind === "GAME" ? "coach.functions.posterGame" : "coach.functions.posterTraining",
	);

	return (
		<PrintSheet>
			<article className="font-sans text-[11pt] leading-snug">
				<header className="flex items-center justify-between gap-6 bg-navy px-6 py-4 text-white">
					<div>
						<h1 className="font-display text-[28pt] uppercase leading-none tracking-wide">
							{title}
						</h1>
						<p className="mt-1 text-[11pt] text-white/85">
							{teamName} · {subtitle}
						</p>
					</div>
					<Crest className="h-16 w-auto" size={64} />
				</header>

				<FunctionsTable doc={doc} />

				{doc.notes.trim() && (
					<section className="mt-4 break-inside-avoid border border-neutral-300 p-3">
						<h2 className="font-display text-[13pt] uppercase tracking-wide">
							{t("coach.functions.posterNotes")}
						</h2>
						<p className="mt-1 whitespace-pre-line">{doc.notes}</p>
					</section>
				)}
			</article>
		</PrintSheet>
	);
}
