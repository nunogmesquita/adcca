import { useEffect, useState } from "react";
import { type EnrollmentSubmissionAdmin, fetchAdminEnrollments } from "../../api/admin";

export function AdminEnrollments() {
	const [enrollments, setEnrollments] = useState<EnrollmentSubmissionAdmin[]>([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		fetchAdminEnrollments()
			.then(setEnrollments)
			.catch(() => setEnrollments([]))
			.finally(() => setLoading(false));
	}, []);

	return (
		<div>
			<h1 className="font-heading text-2xl font-semibold text-gray-800">Inscrições</h1>
			<p className="mt-1 text-sm text-text-light">Todas as inscrições submetidas para 2026/2027</p>

			{loading ? (
				<p className="mt-6 text-sm text-text-light">A carregar...</p>
			) : enrollments.length === 0 ? (
				<p className="mt-6 text-sm text-text-light">Nenhuma inscrição encontrada.</p>
			) : (
				<div className="mt-6 overflow-x-auto rounded-xl border border-border bg-white">
					<table className="w-full text-left text-sm">
						<thead className="border-b border-border bg-bg-light">
							<tr>
								<th className="px-4 py-3 font-medium text-text-light">Atleta</th>
								<th className="px-4 py-3 font-medium text-text-light">Encarregado</th>
								<th className="px-4 py-3 font-medium text-text-light">Email</th>
								<th className="px-4 py-3 font-medium text-text-light">Atividades</th>
								<th className="px-4 py-3 font-medium text-text-light">Irmão</th>
								<th className="px-4 py-3 font-medium text-text-light">Data</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-border">
							{enrollments.map((e) => (
								<tr key={e.id} className="hover:bg-bg-light">
									<td className="px-4 py-3 font-medium text-gray-800">{e.athleteName}</td>
									<td className="px-4 py-3">{e.parentName}</td>
									<td className="px-4 py-3 text-text-light">{e.parentEmail}</td>
									<td className="px-4 py-3">
										<div className="flex flex-wrap gap-1">
											{e.activityCodes.map((code) => (
												<span
													key={code}
													className="rounded bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary"
												>
													{code}
												</span>
											))}
										</div>
									</td>
									<td className="px-4 py-3">{e.hasSibling ? "Sim" : "Não"}</td>
									<td className="px-4 py-3 text-text-light">
										{new Date(e.createdAt).toLocaleDateString("pt-PT")}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}
		</div>
	);
}
