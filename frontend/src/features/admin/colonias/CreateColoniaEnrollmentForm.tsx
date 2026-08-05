import type React from "react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { createAdminColoniaEnrollment, fetchAdminColoniaEdition } from "@/api/adminColonias";
import { type AthleteListItem, fetchAthleteById, fetchAthletes } from "@/api/athletes";
import type { ColoniaEdition } from "@/api/colonias";
import { type ParentListItem, fetchParents } from "@/api/parents";
import { Field, FormSection } from "@/components/form";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { t } from "@/i18n";

export function CreateColoniaEnrollmentForm() {
	const navigate = useNavigate();
	const [searchParams] = useSearchParams();
	const editionId = searchParams.get("edition");

	const [edition, setEdition] = useState<ColoniaEdition | null>(null);
	const [athletes, setAthletes] = useState<AthleteListItem[]>([]);
	const [parents, setParents] = useState<ParentListItem[]>([]);

	// Form state
	const [isAthlete, setIsAthlete] = useState(true);
	const [selectedAthleteId, setSelectedAthleteId] = useState<string | null>(null);
	const [selectedParentId, setSelectedParentId] = useState<string | null>(null);
	const [athleteSearch, setAthleteSearch] = useState("");
	const [parentSearch, setParentSearch] = useState("");
	const [childName, setChildName] = useState("");
	const [childBirthDate, setChildBirthDate] = useState("");
	const [schoolYear, setSchoolYear] = useState("");
	const [observations, setObservations] = useState("");

	// Resolved parent id from athlete
	const [resolvedParentId, setResolvedParentId] = useState<string | null>(null);

	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	// Load edition, athletes, parents
	useEffect(() => {
		if (editionId) {
			fetchAdminColoniaEdition(editionId).then(setEdition);
		}
		fetchAthletes().then(setAthletes);
		fetchParents().then(setParents);
	}, [editionId]);

	// Filter athletes by search
	const filteredAthletes = useMemo(() => {
		if (!athleteSearch.trim()) return athletes.slice(0, 10);
		const q = athleteSearch.toLowerCase();
		return athletes
			.filter((a) => a.name.toLowerCase().includes(q) || a.parentName.toLowerCase().includes(q))
			.slice(0, 10);
	}, [athletes, athleteSearch]);

	// Filter parents by search
	const filteredParents = useMemo(() => {
		if (!parentSearch.trim()) return parents.slice(0, 10);
		const q = parentSearch.toLowerCase();
		return parents
			.filter((p) => p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q))
			.slice(0, 10);
	}, [parents, parentSearch]);

	const selectedAthlete = selectedAthleteId
		? athletes.find((a) => a.id === selectedAthleteId)
		: null;

	const selectedParent = selectedParentId
		? parents.find((p) => p.id === selectedParentId)
		: null;

	function handleAthleteSelect(athlete: AthleteListItem) {
		setSelectedAthleteId(athlete.id);
		setChildName(athlete.name);
		setChildBirthDate(athlete.birthDate);
		setSchoolYear(athlete.schoolYear ?? "");
		setAthleteSearch("");
		// Resolve parent from athlete detail
		fetchAthleteById(athlete.id).then((detail) => {
			setResolvedParentId(detail.parent.id);
		});
	}

	function handleAthleteClear() {
		setSelectedAthleteId(null);
		setResolvedParentId(null);
		setChildName("");
		setChildBirthDate("");
		setSchoolYear("");
	}

	function handleParentSelect(parent: ParentListItem) {
		setSelectedParentId(parent.id);
		setParentSearch("");
	}

	function handleParentClear() {
		setSelectedParentId(null);
	}

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		if (!editionId) return;

		const parentId = isAthlete ? resolvedParentId : selectedParentId;
		if (!parentId) {
			setError("É necessário selecionar um encarregado de educação.");
			return;
		}

		setLoading(true);
		setError(null);

		try {
			await createAdminColoniaEnrollment({
				editionId,
				parentId,
				athleteId: isAthlete ? selectedAthleteId ?? undefined : undefined,
				childName,
				childBirthDate,
				schoolYear: schoolYear || undefined,
				observations: observations || undefined,
			});
			navigate("/admin/colonias");
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: "criar inscrição" }),
			);
		} finally {
			setLoading(false);
		}
	}

	if (!edition) {
		return (
			<div className="max-w-4xl">
				<p className="text-sm text-text-light">{t("common.loading")}</p>
			</div>
		);
	}

	return (
		<AdminEntityForm
			title="Nova Inscrição"
			subtitle={edition.name}
			backLabel="Voltar às Colónias"
			onBack={() => navigate("/admin/colonias")}
			onSubmit={handleSubmit}
			submitLabel="Criar Inscrição"
			loading={loading}
			error={error}
		>
			{/* Mode toggle */}
			<FormSection title="Tipo de inscrição">
				<div className="flex gap-4">
					<label className="flex items-center gap-2 text-sm cursor-pointer">
						<input
							type="radio"
							checked={isAthlete}
							onChange={() => {
								setIsAthlete(true);
								handleParentClear();
							}}
						/>
						Atleta ADCCA
					</label>
					<label className="flex items-center gap-2 text-sm cursor-pointer">
						<input
							type="radio"
							checked={!isAthlete}
							onChange={() => {
								setIsAthlete(false);
								handleAthleteClear();
							}}
						/>
						Não atleta
					</label>
				</div>
			</FormSection>

			{/* Athlete picker */}
			{isAthlete && (
				<FormSection title="Atleta">
					{selectedAthlete ? (
						<div className="flex items-center gap-3 rounded-lg border border-border bg-white px-4 py-3">
							<div className="flex-1">
								<p className="text-sm font-medium text-gray-800">{selectedAthlete.name}</p>
								<p className="text-xs text-text-light">
									{selectedAthlete.birthDate} · EE: {selectedAthlete.parentName}
								</p>
							</div>
							<button
								type="button"
								onClick={handleAthleteClear}
								className="text-xs text-primary hover:underline cursor-pointer"
							>
								{t("common.remove")}
							</button>
						</div>
					) : (
						<div className="space-y-2">
							<input
								type="text"
								value={athleteSearch}
								onChange={(e) => setAthleteSearch(e.target.value)}
								placeholder="Pesquisar atleta por nome..."
								className="form-input w-full"
							/>
							{filteredAthletes.length > 0 ? (
								<div className="max-h-48 overflow-y-auto rounded-lg border border-border">
									{filteredAthletes.map((a) => (
										<button
											key={a.id}
											type="button"
											onClick={() => handleAthleteSelect(a)}
											className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-bg-light transition cursor-pointer"
										>
											<div>
												<p className="text-sm text-gray-800">{a.name}</p>
												<p className="text-xs text-text-light">
													{a.birthDate} · EE: {a.parentName}
												</p>
											</div>
										</button>
									))}
								</div>
							) : athleteSearch.trim() ? (
								<p className="text-xs text-text-light">{t("common.noResults")}</p>
							) : null}
						</div>
					)}
				</FormSection>
			)}

			{/* Parent picker (non-athlete) */}
			{!isAthlete && (
				<FormSection title="Encarregado de Educação">
					{selectedParent ? (
						<div className="flex items-center gap-3 rounded-lg border border-border bg-white px-4 py-3">
							<div className="flex-1">
								<p className="text-sm font-medium text-gray-800">{selectedParent.name}</p>
								<p className="text-xs text-text-light">{selectedParent.email}</p>
							</div>
							<button
								type="button"
								onClick={handleParentClear}
								className="text-xs text-primary hover:underline cursor-pointer"
							>
								{t("common.remove")}
							</button>
						</div>
					) : (
						<div className="space-y-2">
							<input
								type="text"
								value={parentSearch}
								onChange={(e) => setParentSearch(e.target.value)}
								placeholder="Pesquisar EE por nome ou email..."
								className="form-input w-full"
							/>
							{filteredParents.length > 0 ? (
								<div className="max-h-48 overflow-y-auto rounded-lg border border-border">
									{filteredParents.map((p) => (
										<button
											key={p.id}
											type="button"
											onClick={() => handleParentSelect(p)}
											className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-bg-light transition cursor-pointer"
										>
											<div>
												<p className="text-sm text-gray-800">{p.name}</p>
												<p className="text-xs text-text-light">{p.email}</p>
											</div>
										</button>
									))}
								</div>
							) : parentSearch.trim() ? (
								<p className="text-xs text-text-light">{t("common.noResults")}</p>
							) : null}
						</div>
					)}
				</FormSection>
			)}

			{/* Child info (for non-athlete or override) */}
			{!isAthlete && (
				<FormSection title="Criança">
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
						<Field
							label="Nome"
							value={childName}
							onChange={setChildName}
							required
						/>
						<Field
							label="Data de nascimento"
							value={childBirthDate}
							type="date"
							onChange={setChildBirthDate}
							required
						/>
						<Field
							label="Ano escolar"
							value={schoolYear}
							onChange={setSchoolYear}
						/>
					</div>
				</FormSection>
			)}

			{/* Observations */}
			<FormSection title="Observações">
				<textarea
					value={observations}
					onChange={(e) => setObservations(e.target.value)}
					className="form-input w-full"
					rows={3}
					placeholder="Opcional"
				/>
			</FormSection>
		</AdminEntityForm>
	);
}
