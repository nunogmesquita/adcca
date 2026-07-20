import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
	type AdminActivity,
	activateSeason,
	fetchAdminActivities,
	fetchSeasons,
	type Season,
} from "../../api/admin";
import { ActivityForm } from "./components/ActivityForm";
import { AdminListPage } from "./components/AdminListPage";
import { CreateSeasonDialog } from "./components/CreateSeasonDialog";
import { SeasonSelector } from "./components/SeasonSelector";
import { SortableTable } from "./components/SortableTable";

export function AdminActivities() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const [seasons, setSeasons] = useState<Season[]>([]);
	const [selectedSeason, setSelectedSeason] = useState<string>("");
	const [activities, setActivities] = useState<AdminActivity[]>([]);
	const [loading, setLoading] = useState(true);
	const [editingActivity, setEditingActivity] = useState<AdminActivity | null>(null);
	const [showCreateForm, setShowCreateForm] = useState(false);
	const [showCreateSeason, setShowCreateSeason] = useState(false);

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
			.then((data) => {
				setActivities(data);
				if (id) {
					const match = data.find((a) => a.id === id);
					if (match) setEditingActivity(match);
				}
			})
			.finally(() => setLoading(false));
	}, [selectedSeason, id]);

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

	if (showCreateForm || editingActivity) {
		return (
			<ActivityForm
				season={selectedSeason}
				activity={editingActivity}
				onSave={() => {
					setShowCreateForm(false);
					const editId = editingActivity?.id;
					setEditingActivity(null);
					refreshActivities();
					navigate(editId ? `/admin/atividades/${editId}` : "/admin/atividades");
				}}
				onCancel={() => {
					setShowCreateForm(false);
					const editId = editingActivity?.id;
					setEditingActivity(null);
					navigate(editId ? `/admin/atividades/${editId}` : "/admin/atividades");
				}}
				onDelete={() => {
					setEditingActivity(null);
					refreshActivities();
					navigate("/admin/atividades");
				}}
			/>
		);
	}

	return (
		<AdminListPage
			title="Atividades"
			subtitle="Gestão de atividades por época"
			createLabel="Criar atividade"
			onCreate={() => setShowCreateForm(true)}
		>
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
						onEdit={(a) => navigate(`/admin/atividades/${a.id}`)}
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
		</AdminListPage>
	);
}
