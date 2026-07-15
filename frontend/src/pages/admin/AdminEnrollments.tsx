import { useEffect, useMemo, useState } from "react";
import { type EnrollmentSubmissionAdmin, fetchAdminEnrollments } from "../../api/admin";

type SortField = "athleteName" | "parentName" | "parentEmail" | "selections" | "hasSibling" | "createdAt";
type SortDir = "asc" | "desc";

const PINNED_COLUMNS: { key: SortField; label: string }[] = [
	{ key: "athleteName", label: "Atleta" },
];

const ALL_COLUMNS: { key: SortField; label: string }[] = [
	{ key: "parentName", label: "Encarregado de Educação" },
	{ key: "parentEmail", label: "Email" },
	{ key: "selections", label: "Atividades" },
	{ key: "hasSibling", label: "Irmão" },
	{ key: "createdAt", label: "Data" },
];

export function AdminEnrollments() {
	const [enrollments, setEnrollments] = useState<EnrollmentSubmissionAdmin[]>([]);
	const [loading, setLoading] = useState(true);
	const [visibleCols, setVisibleCols] = useState<Set<SortField>>(new Set(ALL_COLUMNS.map((c) => c.key)));

	const [sortField, setSortField] = useState<SortField>("createdAt");
	const [sortDir, setSortDir] = useState<SortDir>("desc");
	const [showColFilter, setShowColFilter] = useState(false);

	useEffect(() => {
		fetchAdminEnrollments()
			.then(setEnrollments)
			.catch(() => setEnrollments([]))
			.finally(() => setLoading(false));
	}, []);

	function handleSort(field: SortField) {
		if (sortField === field) {
			setSortDir(sortDir === "asc" ? "desc" : "asc");
		} else {
			setSortField(field);
			setSortDir("asc");
		}
	}

	function toggleColumn(key: SortField) {
		const next = new Set(visibleCols);
		if (next.has(key)) {
			if (next.size > 1) next.delete(key);
		} else {
			next.add(key);
		}
		setVisibleCols(next);
	}

	const sorted = useMemo(() => {
		return [...enrollments].sort((a, b) => {
			const aVal = getSortValue(a, sortField);
			const bVal = getSortValue(b, sortField);
			const cmp = aVal.localeCompare(bVal, "pt", { numeric: true });
			return sortDir === "asc" ? cmp : -cmp;
		});
	}, [enrollments, sortField, sortDir]);

	const columns = [...PINNED_COLUMNS, ...ALL_COLUMNS.filter((c) => visibleCols.has(c.key))];

	return (
		<div>
			<h1 className="font-heading text-2xl font-semibold text-gray-800">Inscrições</h1>
			<p className="mt-1 text-sm text-text-light">Todas as inscrições submetidas para 2026/2027</p>

			{loading ? (
				<p className="mt-6 text-sm text-text-light">A carregar...</p>
			) : enrollments.length === 0 ? (
				<p className="mt-6 text-sm text-text-light">Nenhuma inscrição encontrada.</p>
			) : (
				<div className="mt-6">
					{/* Column filter */}
					<div className="relative mb-3">
						<button
							type="button"
							onClick={() => setShowColFilter(!showColFilter)}
							className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-text shadow-sm transition hover:border-primary/50 hover:bg-bg-light"
						>
							<span>⚙️</span>
						</button>
						{showColFilter && (
							<div className="absolute left-0 top-full z-10 mt-1 rounded-lg border border-border bg-white p-2 shadow-lg">
								<div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
									{ALL_COLUMNS.map((col) => (
										<button
											key={col.key}
											type="button"
											onClick={() => toggleColumn(col.key)}
											className={`flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs transition ${
												visibleCols.has(col.key)
													? "bg-primary/10 font-medium text-primary"
													: "text-text-light hover:bg-bg-light"
											}`}
										>
											<span className="w-3.5 text-center">
												{visibleCols.has(col.key) ? "✓" : ""}
											</span>
											{col.label}
										</button>
									))}
								</div>
							</div>
						)}
					</div>

					<div className="overflow-x-auto rounded-xl border border-border bg-white">
						<table className="w-full text-left text-sm">
							<thead className="border-b border-border bg-bg-light">
								<tr>
									{columns.map((col) => (
										<th
											key={col.key}
											className="cursor-pointer select-none px-4 py-3 font-medium text-text-light hover:text-gray-800"
											onClick={() => handleSort(col.key)}
										>
											{col.label}
											{sortField === col.key && (
												<span className="ml-1">{sortDir === "asc" ? "↑" : "↓"}</span>
											)}
										</th>
									))}
								</tr>
							</thead>
							<tbody className="divide-y divide-border">
								{sorted.map((e) => (
									<tr key={e.id} className="hover:bg-bg-light">
										{columns.map((col) => (
											<td key={col.key} className="px-4 py-3">
												{renderCell(e, col.key)}
											</td>
										))}
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</div>
			)}
		</div>
	);
}

function getSortValue(e: EnrollmentSubmissionAdmin, field: SortField): string {
	switch (field) {
		case "athleteName": return e.athleteName;
		case "parentName": return e.parentName;
		case "parentEmail": return e.parentEmail;
		case "selections": return e.selections.map((s) => s.assignedActivityCode ?? s.sport).join(", ");
		case "hasSibling": return e.hasSibling ? "1" : "0";
		case "createdAt": return e.createdAt;
	}
}

function renderCell(e: EnrollmentSubmissionAdmin, field: SortField) {
	switch (field) {
		case "athleteName":
			return <span className="font-medium text-gray-800">{e.athleteName}</span>;
		case "parentName":
			return e.parentName;
		case "parentEmail":
			return <span className="text-text-light">{e.parentEmail}</span>;
		case "selections":
			return (
				<div className="flex flex-wrap gap-1">
					{e.selections.map((s) => (
						<span
							key={s.enrollmentId}
							className="group relative cursor-default rounded bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary"
						>
							{s.assignedActivityCode ?? s.sport}
							<span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded bg-gray-800 px-2 py-1 text-xs font-normal text-white opacity-0 transition-opacity group-hover:opacity-100">
								{s.sport} · {s.levelGroup}
							</span>
						</span>
					))}
				</div>
			);
		case "hasSibling":
			return e.hasSibling ? "Sim" : "Não";
		case "createdAt":
			return (
				<span className="text-text-light">
					{new Date(e.createdAt).toLocaleDateString("pt-PT")}
				</span>
			);
	}
}
