import type { FunctionDoc } from "@/api/coachTeams";
import { printableTasks } from "../functions/functionDoc";
import { staffFunctionLabel } from "../functions/staffFunctionLabel";

/** The moments-by-people grid of a Funções document, for paper: used by the poster and the call-up. */
export function FunctionsTable({ doc }: Readonly<{ doc: FunctionDoc }>) {
	return (
		<table className="mt-4 w-full table-fixed border-collapse">
			<thead>
				<tr>
					<th className="w-[16%] border border-neutral-300 bg-neutral-100 p-2 text-justify" />
					{doc.columns.map((column) => (
						<th
							key={column.id}
							className="border border-neutral-300 bg-neutral-100 p-2 text-justify align-top"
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
							className="border border-neutral-300 bg-neutral-50 p-2 text-justify align-top font-display text-[13pt] uppercase tracking-wide"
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
	);
}
