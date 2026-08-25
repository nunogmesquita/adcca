import type React from "react";
import { useState } from "react";
import {
	type ClinicalStatusUpdate,
	type SquadAthlete,
	updateClinicalStatus,
} from "@/api/coachTeams";

interface AthleteDetailModalProps {
	athlete: SquadAthlete;
	teamId: string;
	onClose: () => void;
	onUpdated: (updated: SquadAthlete) => void;
}

export function AthleteDetailModal({
	athlete,
	teamId,
	onClose,
	onUpdated,
}: Readonly<AthleteDetailModalProps>) {
	const [status, setStatus] = useState<ClinicalStatusUpdate["status"]>(
		athlete.clinicalStatus?.status ?? "AVAILABLE",
	);
	const [injuryDescription, setInjuryDescription] = useState(
		athlete.clinicalStatus?.injuryDescription ?? "",
	);
	const [expectedReturn, setExpectedReturn] = useState(
		athlete.clinicalStatus?.expectedReturn ?? "",
	);
	const [notes, setNotes] = useState(athlete.clinicalStatus?.notes ?? "");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const showInjuryFields = status === "INJURED" || status === "RECOVERING";

	const handleSubmit = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		setSaving(true);
		setError(null);
		try {
			const data: ClinicalStatusUpdate = {
				status,
				injuryDescription: showInjuryFields ? injuryDescription || null : null,
				expectedReturn: showInjuryFields && expectedReturn ? expectedReturn : null,
				notes: notes || null,
			};
			const updated = await updateClinicalStatus(teamId, athlete.athleteId, data);
			onUpdated(updated);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao guardar estado clínico");
		} finally {
			setSaving(false);
		}
	};

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
			<div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
				{/* Header */}
				<div className="flex items-start justify-between">
					<div className="flex items-center gap-4">
						{athlete.photoUrl ? (
							<img
								src={athlete.photoUrl}
								alt={athlete.name}
								className="h-14 w-14 rounded-full object-cover"
							/>
						) : (
							<div className="flex h-14 w-14 items-center justify-center rounded-full bg-gray-200 text-lg font-semibold text-text-light">
								{initials(athlete.name)}
							</div>
						)}
						<div>
							<h3 className="text-lg font-semibold text-gray-800">{athlete.name}</h3>
							<p className="text-sm text-text-light">
								{athlete.jerseyNumber != null && `#${athlete.jerseyNumber} · `}
								{athlete.gender === "M" ? "Masculino" : "Feminino"}
							</p>
						</div>
					</div>
					<button
						type="button"
						onClick={onClose}
						className="cursor-pointer rounded-md p-1 text-text-light hover:text-gray-800"
					>
						✕
					</button>
				</div>

				{/* Basic info */}
				<div className="mt-5 grid grid-cols-2 gap-3 rounded-lg bg-gray-50 p-4 text-sm">
					<InfoItem label="Data de nascimento" value={formatDate(athlete.birthDate)} />
					<InfoItem label="Altura" value={athlete.height ? `${athlete.height} cm` : "—"} />
					<InfoItem label="Peso" value={athlete.weight ? `${athlete.weight} kg` : "—"} />
					<InfoItem label="Nº SNS" value={athlete.healthNumber ?? "—"} />
				</div>

				{/* Clinical status form */}
				<form onSubmit={handleSubmit} className="mt-5">
					<h4 className="text-sm font-semibold text-gray-800">Estado Clínico</h4>

					{error && (
						<div className="mt-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
							{error}
						</div>
					)}

					<div className="mt-3 space-y-3">
						<label className="block">
							<span className="block text-xs font-medium text-text-light mb-1">Estado</span>
							<select
								value={status}
								onChange={(e) => setStatus(e.target.value as ClinicalStatusUpdate["status"])}
								className="w-full rounded-md border border-border px-3 py-1.5 text-sm"
							>
								<option value="AVAILABLE">Disponível</option>
								<option value="INJURED">Lesionado</option>
								<option value="RECOVERING">Em recuperação</option>
								<option value="SUSPENDED">Suspenso</option>
							</select>
						</label>

						{showInjuryFields && (
							<>
								<label className="block">
									<span className="block text-xs font-medium text-text-light mb-1">
										Descrição da lesão
									</span>
									<input
										type="text"
										value={injuryDescription}
										onChange={(e) => setInjuryDescription(e.target.value)}
										className="w-full rounded-md border border-border px-3 py-1.5 text-sm"
										placeholder="Ex: Entorse no tornozelo direito"
									/>
								</label>
								<label className="block">
									<span className="block text-xs font-medium text-text-light mb-1">
										Data prevista de retorno
									</span>
									<input
										type="date"
										value={expectedReturn}
										onChange={(e) => setExpectedReturn(e.target.value)}
										className="w-full rounded-md border border-border px-3 py-1.5 text-sm"
									/>
								</label>
							</>
						)}

						<label className="block">
							<span className="block text-xs font-medium text-text-light mb-1">Notas</span>
							<textarea
								value={notes}
								onChange={(e) => setNotes(e.target.value)}
								rows={2}
								className="w-full rounded-md border border-border px-3 py-1.5 text-sm resize-none"
								placeholder="Observações adicionais..."
							/>
						</label>
					</div>

					<div className="mt-5 flex gap-2">
						<button
							type="submit"
							disabled={saving}
							className="cursor-pointer rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 transition disabled:opacity-50"
						>
							{saving ? "A guardar..." : "Guardar"}
						</button>
						<button
							type="button"
							onClick={onClose}
							className="cursor-pointer rounded-lg border border-border px-4 py-2 text-sm font-medium text-text-light hover:bg-gray-50 transition"
						>
							Fechar
						</button>
					</div>
				</form>
			</div>
		</div>
	);
}

// --- Helpers ---

function InfoItem({ label, value }: Readonly<{ label: string; value: string }>) {
	return (
		<div>
			<p className="text-xs text-text-light">{label}</p>
			<p className="font-medium text-gray-800">{value}</p>
		</div>
	);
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

function formatDate(dateStr: string): string {
	const [year, month, day] = dateStr.split("-");
	return `${day}/${month}/${year}`;
}
