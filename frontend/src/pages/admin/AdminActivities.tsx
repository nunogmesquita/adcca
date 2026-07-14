import { useEffect, useState } from "react";
import { type AdminActivity, fetchAdminActivities } from "../../api/admin";

export function AdminActivities() {
	const [activities, setActivities] = useState<AdminActivity[]>([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		fetchAdminActivities()
			.then(setActivities)
			.catch(() => setActivities([]))
			.finally(() => setLoading(false));
	}, []);

	return (
		<div>
			<h1 className="font-heading text-2xl font-semibold text-gray-800">Atividades</h1>
			<p className="mt-1 text-sm text-text-light">Atividades da época 2026/2027</p>

			{loading ? (
				<p className="mt-6 text-sm text-text-light">A carregar...</p>
			) : activities.length === 0 ? (
				<p className="mt-6 text-sm text-text-light">Nenhuma atividade encontrada.</p>
			) : (
				<div className="mt-6 overflow-x-auto rounded-xl border border-border bg-white">
					<table className="w-full text-left text-sm">
						<thead className="border-b border-border bg-bg-light">
							<tr>
								<th className="px-4 py-3 font-medium text-text-light">Código</th>
								<th className="px-4 py-3 font-medium text-text-light">Modalidade</th>
								<th className="px-4 py-3 font-medium text-text-light">Escalão</th>
								<th className="px-4 py-3 font-medium text-text-light">Treinador</th>
								<th className="px-4 py-3 font-medium text-text-light">Preço</th>
								<th className="px-4 py-3 font-medium text-text-light">Local</th>
								<th className="px-4 py-3 font-medium text-text-light">Programa</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-border">
							{activities.map((a) => (
								<tr key={a.id} className="hover:bg-bg-light">
									<td className="px-4 py-3">
										<span className="rounded bg-secondary/10 px-1.5 py-0.5 text-xs font-bold text-secondary">
											{a.code}
										</span>
									</td>
									<td className="px-4 py-3 font-medium text-gray-800">{a.sport}</td>
									<td className="px-4 py-3">{a.level}</td>
									<td className="px-4 py-3 text-text-light">{a.coach ?? "A definir"}</td>
									<td className="px-4 py-3">{a.price} EUR</td>
									<td className="px-4 py-3 text-text-light">{a.location}</td>
									<td className="px-4 py-3">
										<span
											className={`rounded px-1.5 py-0.5 text-xs font-medium ${a.programKey === "HOOPI" ? "bg-secondary/10 text-secondary" : "bg-primary/10 text-primary"}`}
										>
											{a.programKey}
										</span>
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
