import { useEffect, useState } from "react";
import {
	type AdminActivity,
	activateSeason,
	deleteActivity,
	fetchAdminActivities,
	fetchSeasons,
	type Season,
} from "../../api/admin";
import { ActivityForm } from "./components/ActivityForm";
import { CreateSeasonDialog } from "./components/CreateSeasonDialog";
import { DeleteConfirmDialog } from "./components/DeleteConfirmDialog";
import { SeasonSelector } from "./components/SeasonSelector";

export function AdminActivities() {
	const [seasons, setSeasons] = useState<Season[]>([]);
	const [selectedSeason, setSelectedSeason] = useState<string>("");
	const [activities, setActivities] = useState<AdminActivity[]>([]);
	const [loading, setLoading] = useState(true);
	const [editingActivity, setEditingActivity] = useState<AdminActivity | null>(null);
	const [showCreateForm, setShowCreateForm] = useState(false);
	const [showCreateSeason, setShowCreateSeason] = useState(false);
	const [deleteTarget, setDeleteTarget] = useState<AdminActivity | null>(null);
	const [deleteWarning, setDeleteWarning] = useState<string | null>(null);

	useEffect(() => {
		fetchSeasons().then((data) => {
			setSeasons(data);
			const active = data.find((s) => s.isActive);
			if (active) setSelectedSeason(active.name);
		});
	}, []);

	useEffect(() => {
		if (!selectedSeason) return;
		setLoading(true);
		fetchAdminActivities(selectedSeason)
			.then(setActivities)
			.finally(() => setLoading(false));
	}, [selectedSeason]);

	function refreshActivities() {
		if (!selectedSeason) return;
		fetchAdminActivities(selectedSeason).then(setActivities);
	}

	function refreshSeasons() {
		fetchSeasons().then(setSeasons);
	}

	async function handleActivate(seasonId: string) {
		await activateSeason(seasonId);
		refreshSeasons();
	}

	async function handleDelete(activity: AdminActivity) {
		const result = await deleteActivity(activity.id);
		if (result.deleted) {
			refreshActivities();
			setDeleteTarget(null);
			setDeleteWarning(null);
		} else {
			setDeleteWarning(result.message);
		}
	}

	async function handleForceDelete(activity: AdminActivity) {
		await deleteActivity(activity.id, true);
		refreshActivities();
		setDeleteTarget(null);
		setDeleteWarning(null);
	}

	if (showCreateForm || editingActivity) {
		return (
			<ActivityForm
				season={selectedSeason}
				activity={editingActivity}
				onSave={() => {
					setShowCreateForm(false);
					setEditingActivity(null);
					refreshActivities();
				}}
				onCancel={() => {
					setShowCreateForm(false);
					setEditingActivity(null);
				}}
			/>
		);
	}

	return (
		<div>
			<div className="flex items-center justify-between">
				<div>
					<h1 className="font-heading text-2xl font-semibold text-gray-800">Atividades</h1>
					<p className="mt-1 text-sm text-text-light">Gestão de atividades por época</p>
				</div>
				<button
					type="button"
					onClick={() => setShowCreateForm(true)}
					className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark"
				>
					+ Criar atividade
				</button>
			</div>

			<SeasonSelector
				seasons={seasons}
				selected={selectedSeason}
				onSelect={setSelectedSeason}
				onActivate={handleActivate}
				onCreateSeason={() => setShowCreateSeason(true)}
			/>

			{loading ? (
				<p className="mt-6 text-sm text-text-light">A carregar...</p>
			) : activities.length === 0 ? (
				<p className="mt-6 text-sm text-text-light">Nenhuma atividade nesta época.</p>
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
								<th className="px-4 py-3 font-medium text-text-light">Programa</th>
								<th className="px-4 py-3 font-medium text-text-light">Ações</th>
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
									<td className="px-4 py-3">
										<span
											className={`rounded px-1.5 py-0.5 text-xs font-medium ${a.programKey === "HOOPI" ? "bg-secondary/10 text-secondary" : "bg-primary/10 text-primary"}`}
										>
											{a.programKey}
										</span>
									</td>
									<td className="px-4 py-3">
										<div className="flex gap-2">
											<button
												type="button"
												onClick={() => setEditingActivity(a)}
												className="text-xs font-medium text-primary hover:underline"
											>
												Editar
											</button>
											<button
												type="button"
												onClick={() => setDeleteTarget(a)}
												className="text-xs font-medium text-red-600 hover:underline"
											>
												Eliminar
											</button>
										</div>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}

			{showCreateSeason && (
				<CreateSeasonDialog
					seasons={seasons}
					activities={activities}
					onCreated={() => {
						setShowCreateSeason(false);
						refreshSeasons();
					}}
					onClose={() => setShowCreateSeason(false)}
				/>
			)}

			{deleteTarget && (
				<DeleteConfirmDialog
					activity={deleteTarget}
					warning={deleteWarning}
					onConfirm={() => handleDelete(deleteTarget)}
					onForceConfirm={() => handleForceDelete(deleteTarget)}
					onCancel={() => {
						setDeleteTarget(null);
						setDeleteWarning(null);
					}}
				/>
			)}
		</div>
	);
}
