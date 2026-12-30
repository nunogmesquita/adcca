interface TeamsTableProps {
	readonly teamName: string;
	readonly opponent: string;
	/** What is counted, then our number and theirs. */
	readonly rows: readonly (readonly [string, string | number, string | number])[];
}

/** Two sides compared: our numbers on the left, theirs on the right, what each is in the middle. */
export function TeamsTable({ teamName, opponent, rows }: TeamsTableProps) {
	return (
		<div className="overflow-x-auto rounded-lg border border-border bg-surface">
			<table className="w-full text-sm">
				<thead className="bg-surface-container text-xs">
					<tr>
						<th
							scope="col"
							className="w-1/3 px-3 py-2 text-center font-semibold text-status-success-text"
						>
							{teamName}
						</th>
						<th scope="col" className="px-3 py-2" />
						<th
							scope="col"
							className="w-1/3 px-3 py-2 text-center font-semibold text-status-danger-text"
						>
							{opponent}
						</th>
					</tr>
				</thead>
				<tbody className="divide-y divide-border">
					{rows.map(([label, us, them]) => (
						<tr key={label}>
							<td className="px-3 py-2 text-center font-semibold tabular-nums">{us}</td>
							<th scope="row" className="px-3 py-2 text-center font-normal text-text-light">
								{label}
							</th>
							<td className="px-3 py-2 text-center font-semibold tabular-nums">{them}</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}
