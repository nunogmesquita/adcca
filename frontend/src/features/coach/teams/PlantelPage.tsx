import { useCallback, useEffect, useState } from "react";
import { type SquadAthlete, fetchSquad } from "@/api/coachTeams";
import { AthleteDetailModal } from "./AthleteDetailModal";
import { CompetitionCard } from "./CompetitionCard";
import { useTeamContext } from "./TeamContext";

type SortField = "jersey" | "name" | "status";

export function PlantelPage() {
	const { teamId, teamName } = useTeamContext();
	const [squad, setSquad] = useState<SquadAthlete[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [sortBy, setSortBy] = useState<SortField>("jersey");
	const [selectedAthlete, setSelectedAthlete] = useState<SquadAthlete | null>(null);

	const loadSquad = useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			const data = await fetchSquad(teamId);
			setSquad(data);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao carregar plantel");
		} finally {
			setLoading(false);
		}
	}, [teamId]);

	useEffect(() => {
		loadSquad();
	}, [loadSquad]);

	const sortedSquad = sortSquad(squad, sortBy);

	return (
		<div>
			{/* Header */}
			<div className="flex items-center justify-between">
				<div>
					<h2 className="text-lg font-semibold text-gray-800">Plantel — {teamName}</h2>
					<p className="mt-1 text-sm text-text-light">
						Consulte o plantel e o estado clínico dos atletas.
					</p>
				</div>
				{squad.length > 0 && (
					<div className="flex items-center gap-2">
						<span className="text-xs text-text-light">Ordenar:</span>
						<select
							value={sortBy}
							onChange={(e) => setSortBy(e.target.value as SortField)}
							className="rounded-md border border-border bg-white px-2 py-0.5 text-xs text-gray-600"
							aria-label="Ordenar plantel"
						>
							<option value="jersey">Nº camisola</option>
							<option value="name">Nome</option>
							<option value="status">Estado clínico</option>
						</select>
					</div>
				)}
			</div>

			{/* Error */}
			{error && (
				<div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
					{error}
				</div>
			)}

			{/* Competition card */}
			<div className="mt-6">
				<CompetitionCard />
			</div>

			{/* Loading */}
			{loading && <p className="mt-6 text-sm text-text-light">A carregar plantel...</p>}

			{/* Empty state */}
			{!loading && !error && squad.length === 0 && (
				<div className="mt-6 rounded-xl border border-dashed border-border bg-white p-8 text-center">
					<p className="text-sm text-text-light">Nenhum atleta nesta equipa.</p>
				</div>
			)}

			{/* Squad table */}
			{!loading && squad.length > 0 && (
				<div className="mt-6 overflow-hidden rounded-xl border border-border bg-white">
					<table className="w-full text-left text-sm">
						<thead className="border-b border-border bg-gray-50">
							<tr>
								<th className="px-4 py-3 text-xs font-medium text-text-light">#</th>
								<th className="px-4 py-3 text-xs font-medium text-text-light">Atleta</th>
								<th className="px-4 py-3 text-xs font-medium text-text-light">Estado</th>
								<th className="px-4 py-3 text-xs font-medium text-text-light">Ações</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-border">
							{sortedSquad.map((athlete) => (
								<AthleteRow
									key={athlete.athleteId}
									athlete={athlete}
									onSelect={() => setSelectedAthlete(athlete)}
								/>
							))}
						</tbody>
					</table>
				</div>
			)}

			{/* Athlete detail modal */}
			{selectedAthlete && (
				<AthleteDetailModal
					athlete={selectedAthlete}
					teamId={teamId}
					onClose={() => setSelectedAthlete(null)}
					onUpdated={(updated) => {
						setSquad((prev) =>
							prev.map((a) => (a.athleteId === updated.athleteId ? updated : a)),
						);
						setSelectedAthlete(null);
					}}
				/>
			)}
		</div>
	);
}

// --- Athlete Row Component ---

function AthleteRow({
	athlete,
	onSelect,
}: Readonly<{ athlete: SquadAthlete; onSelect: () => void }>) {
	const status = athlete.clinicalStatus?.status ?? "AVAILABLE";

	return (
		<tr className="hover:bg-gray-50 transition">
			<td className="px-4 py-3 text-sm font-medium text-gray-800">
				{athlete.jerseyNumber ?? "—"}
			</td>
			<td className="px-4 py-3">
				<div className="flex items-center gap-3">
					{athlete.photoUrl ? (
						<img
							src={athlete.photoUrl}
							alt={athlete.name}
							className="h-8 w-8 rounded-full object-cover"
						/>
					) : (
						<div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-200 text-xs font-medium text-text-light">
							{initials(athlete.name)}
						</div>
					)}
					<span className="text-sm font-medium text-gray-800">{athlete.name}</span>
				</div>
			</td>
			<td className="px-4 py-3">
				<StatusBadge status={status} />
				{status === "INJURED" && athlete.clinicalStatus?.injuryDescription && (
					<p className="mt-0.5 text-[11px] text-text-light">
						{athlete.clinicalStatus.injuryDescription}
						{athlete.clinicalStatus.expectedReturn &&
							` · Ret: ${formatDateShort(athlete.clinicalStatus.expectedReturn)}`}
					</p>
				)}
				{status === "RECOVERING" && athlete.clinicalStatus?.expectedReturn && (
					<p className="mt-0.5 text-[11px] text-text-light">
						Ret: {formatDateShort(athlete.clinicalStatus.expectedReturn)}
					</p>
				)}
			</td>
			<td className="px-4 py-3">
				<button
					type="button"
					onClick={onSelect}
					className="cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10 transition"
				>
					Ver detalhes
				</button>
			</td>
		</tr>
	);
}

// --- Status Badge ---

function StatusBadge({ status }: Readonly<{ status: string }>) {
	const config = statusConfig(status);
	return (
		<span
			className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${config.classes}`}
		>
			<span>{config.dot}</span>
			{config.label}
		</span>
	);
}

// --- Helpers ---

function statusConfig(status: string): { dot: string; label: string; classes: string } {
	switch (status) {
		case "AVAILABLE":
			return { dot: "🟢", label: "Disponível", classes: "bg-green-50 text-green-700" };
		case "INJURED":
			return { dot: "🔴", label: "Lesionado", classes: "bg-red-50 text-red-700" };
		case "RECOVERING":
			return { dot: "🟡", label: "Em recuperação", classes: "bg-yellow-50 text-yellow-700" };
		case "SUSPENDED":
			return { dot: "⚫", label: "Suspenso", classes: "bg-gray-100 text-gray-700" };
		default:
			return { dot: "🟢", label: "Disponível", classes: "bg-green-50 text-green-700" };
	}
}

function statusPriority(status: string): number {
	switch (status) {
		case "INJURED":
			return 0;
		case "RECOVERING":
			return 1;
		case "SUSPENDED":
			return 2;
		case "AVAILABLE":
			return 3;
		default:
			return 4;
	}
}

function sortSquad(squad: SquadAthlete[], sortBy: SortField): SquadAthlete[] {
	return [...squad].sort((a, b) => {
		switch (sortBy) {
			case "jersey":
				return (a.jerseyNumber ?? 999) - (b.jerseyNumber ?? 999);
			case "name":
				return a.name.localeCompare(b.name, "pt");
			case "status": {
				const pa = statusPriority(a.clinicalStatus?.status ?? "AVAILABLE");
				const pb = statusPriority(b.clinicalStatus?.status ?? "AVAILABLE");
				return pa - pb || a.name.localeCompare(b.name, "pt");
			}
			default:
				return 0;
		}
	});
}

function initials(name: string): string {
	return name
		.split(" ")
		.filter((p) => p.length > 0)
		.slice(0, 2)
		.map((p) => p[0])
		.join("")
		.toUpperCase();
}

function formatDateShort(dateStr: string): string {
	const [_year, month, day] = dateStr.split("-");
	return `${day}/${month}`;
}
