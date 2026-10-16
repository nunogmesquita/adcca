import type { FunctionDoc } from "@/api/coachTeams";
import { Crest } from "@/components/ui/Crest";
import { PrintSheet } from "@/components/ui/PrintSheet";
import { t } from "@/i18n";
import { printableTasks } from "../functions/functionDoc";
import { staffFunctionLabel } from "../functions/staffFunctionLabel";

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

				<table className="mt-4 w-full table-fixed border-collapse">
					<thead>
						<tr>
							<th className="w-[16%] border border-neutral-300 bg-neutral-100 p-2 text-left" />
							{doc.columns.map((column) => (
								<th
									key={column.id}
									className="border border-neutral-300 bg-neutral-100 p-2 text-left align-top"
								>
									<span className="block text-[11pt] font-semibold">{column.name}</span>
									<span className="block text-[9pt] font-normal text-neutral-600">
										{column.vacant ? "" : column.functions.map(staffFunctionLabel).join(" · ")}
									</span>
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{doc.moments.map((moment) => (
							<tr key={moment.id} className="break-inside-avoid">
								<th
									scope="row"
									className="border border-neutral-300 bg-neutral-50 p-2 text-left align-top font-display text-[13pt] uppercase tracking-wide"
								>
									{moment.name}
								</th>
								{doc.columns.map((column) => {
									const tasks = printableTasks(doc, moment.id, column.id);
									return (
										<td key={column.id} className="border border-neutral-300 p-2 align-top">
											{tasks.length > 0 && (
												<ul className="list-disc space-y-0.5 pl-4">
													{tasks.map((task) => (
														<li key={task}>{task}</li>
													))}
												</ul>
											)}
										</td>
									);
								})}
							</tr>
						))}
					</tbody>
				</table>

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
