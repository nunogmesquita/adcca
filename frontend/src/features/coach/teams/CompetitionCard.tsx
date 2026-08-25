import type React from "react";
import { useCallback, useEffect, useState } from "react";
import {
	type CompetitionUpdate,
	deleteCompetition,
	fetchCompetition,
	type TeamCompetition,
	updateCompetition,
} from "@/api/coachTeams";
import { useTeamContext } from "./TeamContext";

export function CompetitionCard() {
	const { teamId } = useTeamContext();
	const [competition, setCompetition] = useState<TeamCompetition | null>(null);
	const [loading, setLoading] = useState(true);
	const [editing, setEditing] = useState(false);
	const [saving, setSaving] = useState(false);
	const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

	const loadCompetition = useCallback(async () => {
		setLoading(true);
		try {
			const data = await fetchCompetition(teamId);
			setCompetition(data);
		} catch {
			// Silently ignore — no competition is a valid state
		} finally {
			setLoading(false);
		}
	}, [teamId]);

	useEffect(() => {
		loadCompetition();
	}, [loadCompetition]);

	const handleSave = async (data: CompetitionUpdate) => {
		setSaving(true);
		try {
			const updated = await updateCompetition(teamId, data);
			setCompetition(updated);
			setEditing(false);
		} catch {
			// Could show error — for now just stop saving
		} finally {
			setSaving(false);
		}
	};

	const handleDelete = async () => {
		try {
			await deleteCompetition(teamId);
			setCompetition(null);
			setShowDeleteConfirm(false);
			setEditing(false);
		} catch {
			// Silently fail
		}
	};

	if (loading) return null;

	// No competition — show add button
	if (!competition && !editing) {
		return (
			<button
				type="button"
				onClick={() => setEditing(true)}
				className="mb-6 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-white px-4 py-4 text-sm font-medium text-text-light transition hover:border-primary hover:text-primary"
			>
				<span>+</span> Adicionar competição
			</button>
		);
	}

	// Edit mode
	if (editing) {
		return (
			<div className="mb-6 rounded-xl border border-border bg-white p-5">
				<CompetitionForm
					initial={competition}
					saving={saving}
					onSave={handleSave}
					onCancel={() => setEditing(false)}
				/>
			</div>
		);
	}

	// Display mode
	return (
		<div className="mb-6 rounded-xl border border-border bg-white p-5">
			<div className="flex items-start justify-between">
				<div>
					<h3 className="text-sm font-semibold text-gray-800">
						{competition?.competitionName}
						{competition?.serie != null && ` · Série ${competition.serie}`}
					</h3>
					<p className="mt-1 text-xs text-text-light">
						📊 {competition?.position != null ? `${competition.position}º lugar · ` : ""}
						{competition?.points} pts · {competition?.gamesPlayed}J {competition?.wins}V{" "}
						{competition?.draws}E {competition?.losses}D · GM {competition?.goalsFor} GS{" "}
						{competition?.goalsAgainst}
					</p>
					{competition?.nextOpponents && competition.nextOpponents.length > 0 && (
						<p className="mt-1 text-xs text-text-light">
							Próx: {competition.nextOpponents.join(" · ")}
						</p>
					)}
				</div>
				<div className="flex items-center gap-1">
					<button
						type="button"
						onClick={() => setEditing(true)}
						className="cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10 transition"
					>
						✏️ Editar
					</button>
					<button
						type="button"
						onClick={() => setShowDeleteConfirm(true)}
						className="cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 transition"
					>
						Eliminar
					</button>
				</div>
			</div>

			{/* Delete confirmation */}
			{showDeleteConfirm && (
				<div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3">
					<p className="text-xs text-red-700">
						Tem a certeza que deseja eliminar os dados da competição?
					</p>
					<div className="mt-2 flex gap-2">
						<button
							type="button"
							onClick={handleDelete}
							className="cursor-pointer rounded-md bg-red-600 px-3 py-1 text-xs font-medium text-white hover:bg-red-700"
						>
							Confirmar
						</button>
						<button
							type="button"
							onClick={() => setShowDeleteConfirm(false)}
							className="cursor-pointer rounded-md border border-border px-3 py-1 text-xs font-medium text-text-light hover:bg-gray-50"
						>
							Cancelar
						</button>
					</div>
				</div>
			)}
		</div>
	);
}

// --- Competition Form ---

function CompetitionForm({
	initial,
	saving,
	onSave,
	onCancel,
}: Readonly<{
	initial: TeamCompetition | null;
	saving: boolean;
	onSave: (data: CompetitionUpdate) => void;
	onCancel: () => void;
}>) {
	const [competitionName, setCompetitionName] = useState(initial?.competitionName ?? "");
	const [serie, setSerie] = useState(initial?.serie?.toString() ?? "");
	const [position, setPosition] = useState(initial?.position?.toString() ?? "");
	const [points, setPoints] = useState(initial?.points?.toString() ?? "0");
	const [gamesPlayed, setGamesPlayed] = useState(initial?.gamesPlayed?.toString() ?? "0");
	const [wins, setWins] = useState(initial?.wins?.toString() ?? "0");
	const [draws, setDraws] = useState(initial?.draws?.toString() ?? "0");
	const [losses, setLosses] = useState(initial?.losses?.toString() ?? "0");
	const [goalsFor, setGoalsFor] = useState(initial?.goalsFor?.toString() ?? "0");
	const [goalsAgainst, setGoalsAgainst] = useState(initial?.goalsAgainst?.toString() ?? "0");
	const [nextOpponents, setNextOpponents] = useState(initial?.nextOpponents?.join(", ") ?? "");

	const handleSubmit = (e: React.SyntheticEvent) => {
		e.preventDefault();
		if (!competitionName.trim()) return;

		onSave({
			competitionName: competitionName.trim(),
			serie: serie ? Number.parseInt(serie, 10) : null,
			position: position ? Number.parseInt(position, 10) : null,
			points: Number.parseInt(points, 10) || 0,
			gamesPlayed: Number.parseInt(gamesPlayed, 10) || 0,
			wins: Number.parseInt(wins, 10) || 0,
			draws: Number.parseInt(draws, 10) || 0,
			losses: Number.parseInt(losses, 10) || 0,
			goalsFor: Number.parseInt(goalsFor, 10) || 0,
			goalsAgainst: Number.parseInt(goalsAgainst, 10) || 0,
			nextOpponents: nextOpponents
				.split(",")
				.map((s) => s.trim())
				.filter(Boolean),
		});
	};

	return (
		<form onSubmit={handleSubmit}>
			<h3 className="text-sm font-semibold text-gray-800 mb-4">
				{initial ? "Editar competição" : "Nova competição"}
			</h3>

			<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
				<label className="block sm:col-span-2">
					<span className="block text-xs font-medium text-text-light mb-1">
						Nome da competição *
					</span>
					<input
						type="text"
						value={competitionName}
						onChange={(e) => setCompetitionName(e.target.value)}
						required
						className="w-full rounded-md border border-border px-3 py-1.5 text-sm"
						placeholder="Campeonato Distrital Infantis"
					/>
				</label>

				<label className="block">
					<span className="block text-xs font-medium text-text-light mb-1">Série</span>
					<input
						type="number"
						value={serie}
						onChange={(e) => setSerie(e.target.value)}
						className="w-full rounded-md border border-border px-3 py-1.5 text-sm"
					/>
				</label>
				<label className="block">
					<span className="block text-xs font-medium text-text-light mb-1">Posição</span>
					<input
						type="number"
						value={position}
						onChange={(e) => setPosition(e.target.value)}
						className="w-full rounded-md border border-border px-3 py-1.5 text-sm"
					/>
				</label>
				<label className="block">
					<span className="block text-xs font-medium text-text-light mb-1">Pontos</span>
					<input
						type="number"
						value={points}
						onChange={(e) => setPoints(e.target.value)}
						className="w-full rounded-md border border-border px-3 py-1.5 text-sm"
					/>
				</label>
				<label className="block">
					<span className="block text-xs font-medium text-text-light mb-1">Jogos disputados</span>
					<input
						type="number"
						value={gamesPlayed}
						onChange={(e) => setGamesPlayed(e.target.value)}
						className="w-full rounded-md border border-border px-3 py-1.5 text-sm"
					/>
				</label>
				<label className="block">
					<span className="block text-xs font-medium text-text-light mb-1">Vitórias</span>
					<input
						type="number"
						value={wins}
						onChange={(e) => setWins(e.target.value)}
						className="w-full rounded-md border border-border px-3 py-1.5 text-sm"
					/>
				</label>
				<label className="block">
					<span className="block text-xs font-medium text-text-light mb-1">Empates</span>
					<input
						type="number"
						value={draws}
						onChange={(e) => setDraws(e.target.value)}
						className="w-full rounded-md border border-border px-3 py-1.5 text-sm"
					/>
				</label>
				<label className="block">
					<span className="block text-xs font-medium text-text-light mb-1">Derrotas</span>
					<input
						type="number"
						value={losses}
						onChange={(e) => setLosses(e.target.value)}
						className="w-full rounded-md border border-border px-3 py-1.5 text-sm"
					/>
				</label>
				<label className="block">
					<span className="block text-xs font-medium text-text-light mb-1">Golos marcados</span>
					<input
						type="number"
						value={goalsFor}
						onChange={(e) => setGoalsFor(e.target.value)}
						className="w-full rounded-md border border-border px-3 py-1.5 text-sm"
					/>
				</label>
				<label className="block">
					<span className="block text-xs font-medium text-text-light mb-1">Golos sofridos</span>
					<input
						type="number"
						value={goalsAgainst}
						onChange={(e) => setGoalsAgainst(e.target.value)}
						className="w-full rounded-md border border-border px-3 py-1.5 text-sm"
					/>
				</label>
				<label className="block sm:col-span-2">
					<span className="block text-xs font-medium text-text-light mb-1">
						Próximos adversários (separados por vírgula)
					</span>
					<input
						type="text"
						value={nextOpponents}
						onChange={(e) => setNextOpponents(e.target.value)}
						className="w-full rounded-md border border-border px-3 py-1.5 text-sm"
						placeholder="Desportivo de Aves, AD Lousada"
					/>
				</label>
			</div>

			<div className="mt-4 flex gap-2">
				<button
					type="submit"
					disabled={saving || !competitionName.trim()}
					className="cursor-pointer rounded-lg bg-primary px-4 py-2 text-xs font-medium text-white hover:bg-primary/90 transition disabled:opacity-50"
				>
					{saving ? "A guardar..." : "Guardar"}
				</button>
				<button
					type="button"
					onClick={onCancel}
					className="cursor-pointer rounded-lg border border-border px-4 py-2 text-xs font-medium text-text-light hover:bg-gray-50 transition"
				>
					Cancelar
				</button>
			</div>
		</form>
	);
}
