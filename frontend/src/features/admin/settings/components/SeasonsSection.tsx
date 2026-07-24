import { useEffect, useState } from "react";
import {
	activateSeason,
	type CreateSeasonRequest,
	createSeason,
	deleteSeason,
	fetchAdminActivities,
	fetchSeasons,
	type Season,
} from "@/api/admin";
import { Button, ConfirmDialog } from "@/components/ui";
import { Feedback } from "./Feedback";

export function SeasonsSection() {
	const [seasons, setSeasons] = useState<Season[]>([]);
	const [activities, setActivities] = useState<{ id: string; sport: string; level: string }[]>([]);
	const [seasonName, setSeasonName] = useState(() => {
		const y = new Date().getFullYear();
		return `${y + 1}/${y + 2}`;
	});
	const [copyFrom, setCopyFrom] = useState("");
	const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
	const [loading, setLoading] = useState(false);
	const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
	const [confirmCreate, setConfirmCreate] = useState(false);
	const [confirmDelete, setConfirmDelete] = useState<Season | null>(null);
	const [deleteLoading, setDeleteLoading] = useState(false);

	useEffect(() => {
		fetchSeasons().then(setSeasons);
	}, []);
	useEffect(() => {
		if (!copyFrom) return;
		fetchAdminActivities(copyFrom).then((a) =>
			setActivities(a.map((x) => ({ id: x.id, sport: x.sport, level: x.level }))),
		);
	}, [copyFrom]);

	function toggleActivity(id: string) {
		setSelectedIds((p) => {
			const n = new Set(p);
			n.has(id) ? n.delete(id) : n.add(id);
			return n;
		});
	}

	async function handleCreate() {
		setConfirmCreate(false);
		setLoading(true);
		setMsg(null);
		try {
			const req: CreateSeasonRequest = {
				name: seasonName,
				copyFromSeason: copyFrom || undefined,
				activityIdsToCopy: copyFrom ? [...selectedIds] : undefined,
			};
			await createSeason(req);
			setSeasons(await fetchSeasons());
			setMsg({ ok: true, text: `Época "${seasonName}" criada com sucesso.` });
			setCopyFrom("");
			setSelectedIds(new Set());
		} catch (e) {
			setMsg({ ok: false, text: e instanceof Error ? e.message : "Erro ao criar época." });
		}
		setLoading(false);
	}

	async function handleDelete() {
		if (!confirmDelete) return;
		setDeleteLoading(true);
		setMsg(null);
		try {
			await deleteSeason(confirmDelete.id);
			setSeasons(await fetchSeasons());
			setMsg({ ok: true, text: `Época "${confirmDelete.name}" eliminada.` });
		} catch (e) {
			setMsg({ ok: false, text: e instanceof Error ? e.message : "Erro ao eliminar." });
		}
		setDeleteLoading(false);
		setConfirmDelete(null);
	}

	async function handleActivate(season: Season) {
		setMsg(null);
		try {
			await activateSeason(season.id);
			setSeasons(await fetchSeasons());
			setMsg({ ok: true, text: `Época "${season.name}" ativa.` });
		} catch (e) {
			setMsg({ ok: false, text: e instanceof Error ? e.message : "Erro." });
		}
	}

	return (
		<section className="rounded-xl border border-border bg-white p-6 shadow-sm">
			<h2 className="mb-4 text-sm font-semibold text-gray-700">Épocas</h2>
			{msg && <Feedback ok={msg.ok} text={msg.text} />}

			{seasons.length > 0 && (
				<div className="mb-6 space-y-2">
					{seasons.map((s) => (
						<div
							key={s.id}
							className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
						>
							<div className="flex items-center gap-2">
								<span className="text-sm font-medium text-gray-800">{s.name}</span>
								{s.active && (
									<span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-semibold text-green-700">
										Ativa
									</span>
								)}
							</div>
							{!s.active && (
								<div className="flex items-center gap-2">
									<button
										type="button"
										onClick={() => handleActivate(s)}
										className="rounded bg-primary/10 px-2 py-1 text-xs font-medium text-primary hover:bg-primary/20 cursor-pointer"
									>
										Definir como ativa
									</button>
									<button
										type="button"
										onClick={() => setConfirmDelete(s)}
										className="rounded bg-red-50 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-100 cursor-pointer"
									>
										Eliminar
									</button>
								</div>
							)}
						</div>
					))}
				</div>
			)}

			<h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-text-light">
				Criar nova época
			</h3>
			<div className="space-y-4">
				<div>
					<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="season-name">
						Nome
					</label>
					<input
						id="season-name"
						type="text"
						value={seasonName}
						onChange={(e) => setSeasonName(e.target.value)}
						placeholder="2027/2028"
						className="form-input"
					/>
				</div>
				<div>
					<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="copy-from">
						Copiar de (opcional)
					</label>
					<select
						id="copy-from"
						value={copyFrom}
						onChange={(e) => {
							setCopyFrom(e.target.value);
							setSelectedIds(new Set());
						}}
						className="form-input"
					>
						<option value="">Não copiar</option>
						{seasons.map((s) => (
							<option key={s.id} value={s.name}>
								{s.name}
							</option>
						))}
					</select>
				</div>
				{copyFrom && activities.length > 0 && (
					<div>
						<div className="mb-2 flex items-center justify-between">
							<span className="text-sm font-medium text-gray-800">Atividades a copiar</span>
							<div className="flex gap-2">
								<button
									type="button"
									onClick={() => setSelectedIds(new Set(activities.map((a) => a.id)))}
									className="text-xs text-primary hover:underline"
								>
									Todas
								</button>
								<button
									type="button"
									onClick={() => setSelectedIds(new Set())}
									className="text-xs text-text-light hover:underline"
								>
									Nenhuma
								</button>
							</div>
						</div>
						<div className="max-h-48 overflow-y-auto rounded border border-border p-2">
							{activities.map((a) => (
								<label key={a.id} className="flex cursor-pointer items-center gap-2 py-1">
									<input
										type="checkbox"
										checked={selectedIds.has(a.id)}
										onChange={() => toggleActivity(a.id)}
										className="h-3.5 w-3.5 accent-primary"
									/>
									<span className="text-xs">
										<strong>{a.sport}</strong> — {a.level}
									</span>
								</label>
							))}
						</div>
					</div>
				)}
				<Button
					onClick={() => setConfirmCreate(true)}
					loading={loading}
					loadingText="A criar..."
					disabled={!seasonName}
				>
					Criar época
				</Button>
			</div>

			<ConfirmDialog
				open={confirmCreate}
				title="Criar época"
				message={`Criar a época "${seasonName}"?`}
				confirmLabel="Criar"
				variant="primary"
				loading={loading}
				onConfirm={handleCreate}
				onCancel={() => setConfirmCreate(false)}
			/>
			<ConfirmDialog
				open={confirmDelete !== null}
				title="Eliminar época"
				message={`Eliminar "${confirmDelete?.name}"? Não pode ser revertida.`}
				confirmLabel="Eliminar"
				variant="danger"
				loading={deleteLoading}
				onConfirm={handleDelete}
				onCancel={() => setConfirmDelete(null)}
			/>
		</section>
	);
}
