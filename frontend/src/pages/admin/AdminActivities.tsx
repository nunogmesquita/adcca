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
import { SortableTable } from "./components/SortableTable";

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
			const active = data.find((s) => s.active);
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
					className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark cursor-pointer"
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
				<div className="mt-6">
					<SortableTable
						activities={activities}
						season={selectedSeason}
						onEdit={(a) => setEditingActivity(a)}
						onDelete={(a) => setDeleteTarget(a)}
					/>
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
