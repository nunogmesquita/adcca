import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
	type AthleteDetail,
	type AthleteListItem,
	deleteAthlete,
	fetchAthleteById,
	fetchAthletes,
	linkSibling,
	type UpdateAthleteRequest,
	unlinkSibling,
	updateAthlete,
} from "../../api/admin";
import { addAthletesToTeam, fetchTeams, removeAthleteFromTeam, type Team } from "../../api/teams";
import { downloadModelo2, printModelo2 } from "../../utils/fillModelo2";
import { formatSchoolYear } from "../../utils/schoolYear";
import { AthletePaymentsSection } from "./components/AthletePaymentsSection";

const SCHOOL_YEAR_OPTIONS = [
	{ value: "VERDINHOS", label: "Verdinhos" },
	{ value: "VERDES", label: "Verdes" },
	{ value: "LARANJAS", label: "Laranjas" },
	{ value: "AMARELOS", label: "Amarelos" },
	{ value: "AZUIS", label: "Azuis" },
	{ value: "VERMELHOS", label: "Vermelhos" },
	{ value: "ANO_1", label: "1.º Ano" },
	{ value: "ANO_2", label: "2.º Ano" },
	{ value: "ANO_3", label: "3.º Ano" },
	{ value: "ANO_4", label: "4.º Ano" },
	{ value: "ANO_5", label: "5.º Ano" },
	{ value: "ANO_6", label: "6.º Ano" },
	{ value: "ANO_7", label: "7.º Ano" },
	{ value: "ANO_8", label: "8.º Ano" },
	{ value: "ANO_9", label: "9.º Ano" },
	{ value: "ANO_10", label: "10.º Ano" },
	{ value: "ANO_11", label: "11.º Ano" },
	{ value: "ANO_12", label: "12.º Ano" },
	{ value: "ANO_FAC_1", label: "1.º Ano Faculdade" },
];

import { validateCc, validateNif } from "../enrollment/enrollment.utils";

function buildFormFromAthlete(a: AthleteDetail): UpdateAthleteRequest {
	return {
		name: a.name,
		birthDate: a.birthDate,
		gender: a.gender,
		schoolYear: a.schoolYear,
		nif: a.nif,
		cc: a.cc,
		ccValidity: a.ccValidity,
		niss: a.niss,
		healthNumber: a.healthNumber,
		address: a.address,
		zipCode: a.zipCode,
		city: a.city,
		phone: a.phone,
		height: a.height,
		weight: a.weight,
		isCaldinhasStudent: a.isCaldinhasStudent,
		parent: {
			name: a.parent.name,
			email: a.parent.email,
			phone: a.parent.phone ?? "",
			nif: a.parent.nif,
			cc: a.parent.cc,
			relation: a.parent.relation,
			whatsAppConsent: a.parent.whatsAppConsent,
		},
	};
}

export function AthleteDetailPage() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const [athlete, setAthlete] = useState<AthleteDetail | null>(null);
	const [loading, setLoading] = useState(true);
	const [editing, setEditing] = useState(false);
	const [saving, setSaving] = useState(false);
	const [deleting, setDeleting] = useState(false);
	const [showDeleteDialog, setShowDeleteDialog] = useState(false);
	const [error, setError] = useState<string | null>(null);

	// Form state
	const [form, setForm] = useState<UpdateAthleteRequest | null>(null);

	// Teams where athlete is a member
	const [athleteTeams, setAthleteTeams] = useState<{ team: Team; jerseyNumber: number | null }[]>(
		[],
	);
	const [availableTeamsByActivity, setAvailableTeamsByActivity] = useState<Record<string, Team[]>>(
		{},
	);
	const [assigningTeam, setAssigningTeam] = useState<string | null>(null);
	const [pdfAction, setPdfAction] = useState<"download" | "print" | null>(null);
	const [showModelo2Picker, setShowModelo2Picker] = useState(false);

	// Sibling linking
	const [showLinkSibling, setShowLinkSibling] = useState(false);
	const [siblingSearch, setSiblingSearch] = useState("");
	const [allAthletes, setAllAthletes] = useState<AthleteListItem[]>([]);
	const [linkingId, setLinkingId] = useState<string | null>(null);
	const siblingSearchRef = useRef<HTMLInputElement>(null);
	const [siblingConfirm, setSiblingConfirm] = useState<{
		action: "link" | "unlink";
		siblingId: string;
		siblingName: string;
	} | null>(null);

	useEffect(() => {
		if (!id) return;
		setLoading(true);
		fetchAthleteById(id)
			.then((data) => {
				setAthlete(data);
				setForm(buildFormFromAthlete(data));
			})
			.catch(() => setError("Atleta não encontrado."))
			.finally(() => setLoading(false));
	}, [id]);

	// Load teams for the athlete and available teams per enrolled sport
	useEffect(() => {
		if (!id || !athlete) return;

		// Collect unique sportKeys from active enrollments
		const sportKeys = [
			...new Set(
				athlete.enrollmentHistory
					.flatMap((e) => e.selections)
					.filter((s) => s.status === "ACTIVE")
					.map((s) => s.sportKey),
			),
		];

		Promise.all(sportKeys.map((sport) => fetchTeams(sport).catch(() => [] as Team[])))
			.then((results) => {
				const bySport: Record<string, Team[]> = {};
				const matched: { team: Team; jerseyNumber: number | null }[] = [];

				for (let i = 0; i < sportKeys.length; i++) {
					const key = sportKeys[i];
					const teamList = results[i];
					if (!key || !teamList) continue;
					bySport[key] = teamList;
					for (const team of teamList) {
						const membership = team.athletes.find((a) => a.id === id);
						if (membership && !matched.some((m) => m.team.id === team.id)) {
							matched.push({ team, jerseyNumber: membership.jerseyNumber });
						}
					}
				}

				setAvailableTeamsByActivity(bySport);
				setAthleteTeams(matched);
			})
			.catch(() => {
				setAthleteTeams([]);
				setAvailableTeamsByActivity({});
			});
	}, [id, athlete]);

	function hasValidationErrors(): boolean {
		if (!form) return true;
		if (form.phone && !/^9\d{8}$/.test(form.phone)) return true;
		if (form.nif && !validateNif(form.nif)) return true;
		if (form.cc && !validateCc(form.cc)) return true;
		if (form.niss && !/^\d{11}$/.test(form.niss)) return true;
		if (form.healthNumber && !/^\d{9}$/.test(form.healthNumber)) return true;
		if (form.zipCode && !/^\d{4}-\d{3}$/.test(form.zipCode)) return true;
		if (
			form.parent.email &&
			!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(form.parent.email)
		)
			return true;
		if (form.parent.phone && !/^9\d{8}$/.test(form.parent.phone)) return true;
		if (form.parent.nif && !validateNif(form.parent.nif)) return true;
		return false;
	}

	async function handleSave() {
		if (!id || !form) return;
		if (hasValidationErrors()) {
			setError("Existem campos com erros de validação.");
			return;
		}
		setSaving(true);
		setError(null);
		try {
			// Clean up empty strings to null for optional fields before sending
			const cleanedForm: UpdateAthleteRequest = {
				...form,
				schoolYear: form.schoolYear || null,
				nif: form.nif || null,
				cc: form.cc || null,
				ccValidity: form.ccValidity || null,
				niss: form.niss || null,
				healthNumber: form.healthNumber || null,
				address: form.address || null,
				zipCode: form.zipCode || null,
				city: form.city || null,
				phone: form.phone || null,
				height: form.height && form.height > 0 ? form.height : null,
				weight: form.weight && form.weight > 0 ? form.weight : null,
				parent: {
					...form.parent,
					phone: form.parent.phone || null,
					nif: form.parent.nif || null,
					cc: form.parent.cc || null,
				},
			};
			const updated = await updateAthlete(id, cleanedForm);
			setAthlete(updated);
			setForm(buildFormFromAthlete(updated));
			setEditing(false);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao guardar.");
		} finally {
			setSaving(false);
		}
	}

	function handleCancel() {
		if (athlete) {
			setForm(buildFormFromAthlete(athlete));
		}
		setEditing(false);
		setError(null);
	}

	const hasFutsalEnrollment = athlete?.enrollmentHistory.some((e) =>
		e.selections.some((s) => s.sportKey === "FUTSAL"),
	);
	const futsalTeam = athleteTeams.find((t) => t.team.sportKey === "FUTSAL");

	const handleModelo2 = async (action: "download" | "print") => {
		if (!athlete) return;
		setPdfAction(action);
		const futsalEnrollment = athlete.enrollmentHistory.find((e) =>
			e.selections.some((s) => s.sportKey === "FUTSAL"),
		);
		const data = {
			athleteName: athlete.name,
			birthDate: athlete.birthDate,
			gender: athlete.gender,
			nif: athlete.nif,
			cc: athlete.cc,
			niss: athlete.niss,
			healthNumber: athlete.healthNumber,
			address: athlete.address,
			zipCode: athlete.zipCode,
			city: athlete.city,
			phone: athlete.phone,
			parentName: athlete.parent.name,
			parentPhone: athlete.parent.phone,
			parentEmail: athlete.parent.email,
			parentRelation: athlete.parent.relation,
			jerseyNumber: futsalTeam?.jerseyNumber,
			season: futsalEnrollment?.season,
			level: futsalTeam?.team.level,
		};
		try {
			if (action === "print") await printModelo2(data);
			else await downloadModelo2(data);
		} finally {
			setPdfAction(null);
		}
	};

	async function handleDelete() {
		if (!id) return;
		setDeleting(true);
		try {
			await deleteAthlete(id);
			navigate("/admin/atletas");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao eliminar.");
			setDeleting(false);
			setShowDeleteDialog(false);
		}
	}

	async function confirmSiblingAction() {
		if (!id || !siblingConfirm) return;
		const { action, siblingId } = siblingConfirm;
		setLinkingId(siblingId);
		setSiblingConfirm(null);
		try {
			const updated =
				action === "link" ? await linkSibling(id, siblingId) : await unlinkSibling(id, siblingId);
			setAthlete(updated);
			if (action === "link") {
				setShowLinkSibling(false);
				setSiblingSearch("");
			}
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao atualizar irmão.");
		} finally {
			setLinkingId(null);
		}
	}

	if (loading) {
		return <p className="text-sm text-text-light">A carregar...</p>;
	}

	if (error && !athlete) {
		return (
			<div>
				<button
					type="button"
					onClick={() => navigate("/admin/atletas")}
					className="mb-4 text-sm text-primary hover:underline cursor-pointer"
				>
					← Voltar aos atletas
				</button>
				<p className="text-sm text-red-600">{error}</p>
			</div>
		);
	}

	if (!athlete || !form) return null;

	const athleteId = id as string;

	return (
		<div className="max-w-4xl">
			{/* Back + Actions */}
			<div className="flex items-center justify-between mb-6">
				<button
					type="button"
					onClick={() => navigate("/admin/atletas")}
					className="text-sm text-primary hover:underline cursor-pointer"
				>
					← Voltar aos atletas
				</button>
				{!editing ? (
					<div className="flex gap-2">
						{hasFutsalEnrollment && (
							<button
								type="button"
								disabled={pdfAction !== null}
								onClick={() => setShowModelo2Picker(true)}
								className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-text hover:bg-bg-light disabled:opacity-50 cursor-pointer"
							>
								{pdfAction !== null ? "A processar..." : "Modelo 2"}
							</button>
						)}
						<button
							type="button"
							onClick={() => setEditing(true)}
							className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark cursor-pointer"
						>
							Editar
						</button>
						<button
							type="button"
							onClick={() => setShowDeleteDialog(true)}
							className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
						>
							Eliminar
						</button>
					</div>
				) : (
					<div className="flex gap-2">
						<button
							type="button"
							onClick={handleCancel}
							className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-text-light hover:text-text cursor-pointer"
						>
							Cancelar
						</button>
						<button
							type="button"
							onClick={handleSave}
							disabled={saving}
							className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-50 cursor-pointer"
						>
							{saving ? "A guardar..." : "Guardar"}
						</button>
					</div>
				)}
			</div>

			{error && <p className="mb-4 text-sm text-red-600">{error}</p>}

			{/* Header with photo placeholder */}
			<div className="flex items-start gap-6 mb-8">
				<div className="h-24 w-24 shrink-0 rounded-full bg-gray-200 flex items-center justify-center text-gray-400 text-xs text-center">
					<span>
						Foto
						<br />
						(em breve)
					</span>
				</div>
				<div>
					<h1 className="text-2xl font-semibold text-gray-800">{athlete.name}</h1>
					<p className="text-sm text-text-light mt-1">
						{athlete.gender === "M" ? "Masculino" : "Feminino"} ·{" "}
						{new Date(athlete.birthDate).toLocaleDateString("pt-PT")} ·{" "}
						{formatSchoolYear(athlete.schoolYear) || "Sem ano escolar"}
					</p>
					<p className="text-xs text-text-light mt-1">
						Registado em {new Date(athlete.createdAt).toLocaleDateString("pt-PT")}
					</p>
				</div>
			</div>

			{/* Personal Info */}
			<Section title="Dados pessoais">
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
					<Field
						label="Nome"
						value={form.name}
						required
						editing={editing}
						onChange={(v) => setForm({ ...form, name: v })}
					/>
					<Field
						label="Data de nascimento"
						value={form.birthDate}
						type="date"
						required
						editing={editing}
						onChange={(v) => setForm({ ...form, birthDate: v })}
					/>
					<SelectField
						label="Género"
						value={form.gender}
						options={[
							{ value: "M", label: "Masculino" },
							{ value: "F", label: "Feminino" },
						]}
						required
						editing={editing}
						onChange={(v) => setForm({ ...form, gender: v })}
					/>
					<SelectField
						label="Ano escolar"
						value={form.schoolYear ?? ""}
						options={SCHOOL_YEAR_OPTIONS}
						nullable
						nullLabel="— Sem ano escolar —"
						displayValue={formatSchoolYear(form.schoolYear)}
						editing={editing}
						onChange={(v) => setForm({ ...form, schoolYear: v || null })}
					/>
					<Field
						label="Contacto"
						value={form.phone ?? ""}
						editing={editing}
						onChange={(v) => setForm({ ...form, phone: v || null })}
						maxLength={9}
						digitsOnly
						validate={(v) => /^9\d{8}$/.test(v)}
						errorMessage="Contacto inválido (9 dígitos, começando por 9)"
					/>
					<Field
						label="NIF"
						value={form.nif ?? ""}
						editing={editing}
						onChange={(v) => setForm({ ...form, nif: v || null })}
						maxLength={9}
						digitsOnly
						validate={validateNif}
						errorMessage="NIF inválido"
					/>
					<Field
						label="CC"
						value={form.cc ?? ""}
						editing={editing}
						onChange={(v) => setForm({ ...form, cc: v || null })}
						maxLength={13}
						validate={validateCc}
						errorMessage="N.º CC inválido"
					/>
					<Field
						label="Validade CC"
						value={form.ccValidity ?? ""}
						type="date"
						editing={editing}
						onChange={(v) => setForm({ ...form, ccValidity: v || null })}
					/>
					<Field
						label="NISS"
						value={form.niss ?? ""}
						editing={editing}
						onChange={(v) => setForm({ ...form, niss: v || null })}
						maxLength={11}
						digitsOnly
						validate={(v) => /^\d{11}$/.test(v)}
						errorMessage="NISS inválido (11 dígitos)"
					/>
					<Field
						label="N.º Utente"
						value={form.healthNumber ?? ""}
						editing={editing}
						onChange={(v) => setForm({ ...form, healthNumber: v || null })}
						maxLength={9}
						digitsOnly
						validate={(v) => /^\d{9}$/.test(v)}
						errorMessage="N.º Utente inválido (9 dígitos)"
					/>
					<Field
						label="Morada"
						value={form.address ?? ""}
						editing={editing}
						onChange={(v) => setForm({ ...form, address: v || null })}
					/>
					<Field
						label="Código postal"
						value={form.zipCode ?? ""}
						editing={editing}
						onChange={(v) => setForm({ ...form, zipCode: v || null })}
						maxLength={8}
						validate={(v) => /^\d{4}-\d{3}$/.test(v)}
						errorMessage="Código postal inválido (formato: 0000-000)"
					/>
					<Field
						label="Localidade"
						value={form.city ?? ""}
						editing={editing}
						onChange={(v) => setForm({ ...form, city: v || null })}
					/>
					<Field
						label="Altura (cm)"
						value={form.height != null ? String(form.height) : ""}
						type="number"
						editing={editing}
						onChange={(v) => setForm({ ...form, height: v ? Number(v) : null })}
					/>
					<Field
						label="Peso (kg)"
						value={form.weight != null ? String(form.weight) : ""}
						type="number"
						editing={editing}
						onChange={(v) => setForm({ ...form, weight: v ? Number(v) : null })}
					/>
					<CheckboxField
						label="Aluno das Caldinhas"
						checked={form.isCaldinhasStudent}
						editing={editing}
						onChange={(v) => setForm({ ...form, isCaldinhasStudent: v })}
					/>
				</div>
			</Section>

			{/* Parent Info */}
			<Section title="Encarregado de Educação">
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
					<Field
						label="Nome"
						value={form.parent.name}
						required
						editing={editing}
						onChange={(v) => setForm({ ...form, parent: { ...form.parent, name: v } })}
					/>
					<Field
						label="Email"
						value={form.parent.email}
						type="email"
						required
						editing={editing}
						onChange={(v) => setForm({ ...form, parent: { ...form.parent, email: v } })}
						validate={(v) => /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(v)}
						errorMessage="Email inválido"
					/>
					<Field
						label="Contacto"
						value={form.parent.phone ?? ""}
						editing={editing}
						onChange={(v) => setForm({ ...form, parent: { ...form.parent, phone: v } })}
						maxLength={9}
						digitsOnly
						validate={(v) => /^9\d{8}$/.test(v)}
						errorMessage="Contacto inválido (9 dígitos, começando por 9)"
					/>
					<Field
						label="NIF"
						value={form.parent.nif ?? ""}
						editing={editing}
						onChange={(v) => setForm({ ...form, parent: { ...form.parent, nif: v || null } })}
						maxLength={9}
						digitsOnly
						validate={validateNif}
						errorMessage="NIF inválido"
					/>
					<Field
						label="CC"
						value={form.parent.cc ?? ""}
						editing={editing}
						onChange={(v) => setForm({ ...form, parent: { ...form.parent, cc: v || null } })}
						maxLength={13}
						validate={validateCc}
						errorMessage="N.º CC inválido"
					/>
					<SelectField
						label="Relação"
						value={form.parent.relation}
						options={[
							{ value: "PAI", label: "Pai" },
							{ value: "MAE", label: "Mãe" },
							{ value: "TUTOR", label: "Tutor" },
							{ value: "OUTRO", label: "Outro" },
						]}
						required
						editing={editing}
						onChange={(v) => setForm({ ...form, parent: { ...form.parent, relation: v } })}
					/>
					<CheckboxField
						label="Consentimento WhatsApp"
						checked={form.parent.whatsAppConsent}
						editing={editing}
						onChange={(v) => setForm({ ...form, parent: { ...form.parent, whatsAppConsent: v } })}
					/>
				</div>
			</Section>

			{/* Siblings */}
			<Section title="Irmãos">
				<div className="space-y-3">
					{(athlete.siblings ?? []).length === 0 ? (
						<p className="text-sm text-text-light">Sem irmãos registados.</p>
					) : (
						<div className="flex flex-wrap gap-3">
							{athlete.siblings.map((sibling) => (
								<div
									key={sibling.id}
									className="flex items-center gap-3 rounded-lg border border-border p-3"
								>
									<button
										type="button"
										onClick={() => navigate(`/admin/atletas/${sibling.id}`)}
										className="flex items-center gap-3 hover:opacity-75 transition cursor-pointer"
									>
										<div className="h-10 w-10 shrink-0 rounded-full bg-gray-200 flex items-center justify-center text-xs font-semibold text-gray-500">
											{sibling.name.charAt(0)}
										</div>
										<div className="text-left">
											<p className="text-sm font-medium text-gray-800">{sibling.name}</p>
											<p className="text-xs text-text-light">
												{sibling.gender === "M" ? "M" : "F"} ·{" "}
												{new Date(sibling.birthDate).toLocaleDateString("pt-PT")}
												{sibling.schoolYear && ` · ${formatSchoolYear(sibling.schoolYear)}`}
											</p>
										</div>
									</button>
									<button
										type="button"
										onClick={() =>
											setSiblingConfirm({
												action: "unlink",
												siblingId: sibling.id,
												siblingName: sibling.name,
											})
										}
										disabled={linkingId === sibling.id}
										className="ml-auto text-xs text-red-500 hover:text-red-700 disabled:opacity-50 cursor-pointer"
										title="Remover ligação"
									>
										✕
									</button>
								</div>
							))}
						</div>
					)}
					<button
						type="button"
						onClick={() => {
							if (!showLinkSibling) {
								fetchAthletes()
									.then(setAllAthletes)
									.catch(() => {});
							}
							setShowLinkSibling((v) => !v);
							setSiblingSearch("");
							setTimeout(() => siblingSearchRef.current?.focus(), 50);
						}}
						className="text-sm text-primary hover:underline cursor-pointer"
					>
						{showLinkSibling ? "Cancelar" : "+ Ligar irmão/ã"}
					</button>
					{showLinkSibling && (
						<div className="mt-2 rounded-lg border border-border p-3">
							<input
								ref={siblingSearchRef}
								type="text"
								placeholder="Pesquisar atleta por nome..."
								value={siblingSearch}
								onChange={(e) => setSiblingSearch(e.target.value)}
								className="w-full rounded border border-border px-3 py-1.5 text-sm focus:border-primary focus:outline-none"
							/>
							<div className="mt-2 max-h-48 overflow-y-auto space-y-1">
								{allAthletes
									.filter(
										(a) =>
											a.id !== id &&
											!athlete.siblings.some((s) => s.id === a.id) &&
											a.name.toLowerCase().includes(siblingSearch.toLowerCase()),
									)
									.slice(0, 10)
									.map((a) => (
										<button
											key={a.id}
											type="button"
											onClick={() =>
												setSiblingConfirm({
													action: "link",
													siblingId: a.id,
													siblingName: a.name,
												})
											}
											disabled={linkingId === a.id}
											className="w-full text-left rounded px-3 py-2 text-sm hover:bg-bg-light disabled:opacity-50 cursor-pointer"
										>
											<span className="font-medium">{a.name}</span>
											<span className="ml-2 text-xs text-text-light">
												{new Date(a.birthDate).toLocaleDateString("pt-PT")} · {a.parentName}
											</span>
										</button>
									))}
								{siblingSearch.length > 0 &&
									allAthletes.filter(
										(a) =>
											a.id !== id &&
											!athlete.siblings.some((s) => s.id === a.id) &&
											a.name.toLowerCase().includes(siblingSearch.toLowerCase()),
									).length === 0 && (
										<p className="text-xs text-text-light px-3 py-2">Nenhum atleta encontrado.</p>
									)}
							</div>
						</div>
					)}
				</div>
			</Section>

			{/* Teams */}
			<Section title="Equipas">
				{(() => {
					// Collect unique active enrollments by sportKey (deduplicated)
					const seen = new Set<string>();
					const activeSelections = athlete.enrollmentHistory
						.flatMap((e) => e.selections)
						.filter((s) => s.status === "ACTIVE" && !seen.has(s.sportKey) && seen.add(s.sportKey));

					if (activeSelections.length === 0) {
						return <p className="text-sm text-text-light">Sem inscrições ativas.</p>;
					}

					return (
						<div className="space-y-4">
							{activeSelections.map((sel) => {
								const teams = (availableTeamsByActivity[sel.sportKey] ?? []).filter(
									(t) => t.levelGroupKey === sel.levelGroup,
								);
								const currentMembership = athleteTeams.find((t) =>
									teams.some((team) => team.id === t.team.id),
								);
								const currentTeamId = currentMembership?.team.id ?? "";

								return (
									<div key={sel.enrollmentId} className="flex items-center gap-3">
										<div className="min-w-0 flex-1">
											<p className="text-xs font-medium text-text-light mb-1">
												{sel.sport} — {sel.levelGroup}
											</p>
											{teams.length === 0 ? (
												<p className="text-sm text-text-light">
													Sem equipas criadas para esta atividade.
												</p>
											) : (
												<select
													value={currentTeamId}
													disabled={assigningTeam === sel.enrollmentId}
													onChange={async (e) => {
														const newTeamId = e.target.value;
														setAssigningTeam(sel.enrollmentId);
														try {
															// Remove from current team if any
															if (currentTeamId) {
																await removeAthleteFromTeam(currentTeamId, athleteId);
															}
															// Add to new team if selected
															if (newTeamId) {
																const updated = await addAthletesToTeam(newTeamId, {
																	athleteIds: [athleteId],
																});
																const membership = updated.athletes.find((a) => a.id === athleteId);
																setAthleteTeams((prev) => [
																	...prev.filter(
																		(t) => !teams.some((team) => team.id === t.team.id),
																	),
																	{ team: updated, jerseyNumber: membership?.jerseyNumber ?? null },
																]);
															} else {
																setAthleteTeams((prev) =>
																	prev.filter((t) => !teams.some((team) => team.id === t.team.id)),
																);
															}
														} catch (err) {
															setError(
																err instanceof Error ? err.message : "Erro ao atribuir equipa.",
															);
														} finally {
															setAssigningTeam(null);
														}
													}}
													className="w-full rounded border border-border bg-white px-3 py-1.5 text-sm text-gray-800 focus:border-primary focus:outline-none disabled:opacity-50"
												>
													<option value="">— Sem equipa —</option>
													{teams.map((team) => (
														<option key={team.id} value={team.id}>
															{team.name}
														</option>
													))}
												</select>
											)}
										</div>
										{assigningTeam === sel.enrollmentId && (
											<span className="text-xs text-text-light shrink-0">A guardar...</span>
										)}
									</div>
								);
							})}
						</div>
					);
				})()}
			</Section>

			{/* Enrollment History */}
			<Section title="Histórico de inscrições">
				{athlete.enrollmentHistory.length === 0 ? (
					<p className="text-sm text-text-light">Sem inscrições registadas.</p>
				) : (
					<div className="space-y-4">
						{athlete.enrollmentHistory.map((entry) => (
							<div key={entry.submissionId} className="rounded-lg border border-border p-4">
								<div className="flex items-center justify-between mb-2">
									<span className="text-sm font-semibold text-gray-800">Época {entry.season}</span>
									<span className="text-xs text-text-light">
										{new Date(entry.createdAt).toLocaleDateString("pt-PT")}
									</span>
								</div>
								<div className="flex flex-wrap gap-2">
									{entry.selections.map((sel) => (
										<span
											key={sel.enrollmentId}
											className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium ${
												sel.status === "ACTIVE"
													? "bg-green-100 text-green-700"
													: sel.status === "CANCELLED"
														? "bg-red-100 text-red-600"
														: "bg-gray-100 text-gray-600"
											}`}
										>
											{sel.sport} — {sel.levelGroup}
										</span>
									))}
								</div>
								{(entry.hasSibling || entry.isCoachChild) && (
									<div className="mt-2 flex gap-3 text-xs text-text-light">
										{entry.hasSibling && <span>Irmão inscrito</span>}
										{entry.isCoachChild && <span>Filho de treinador</span>}
									</div>
								)}
							</div>
						))}
					</div>
				)}
			</Section>

			{/* Documents placeholder */}
			<Section title="Documentos">
				<div className="rounded-lg border-2 border-dashed border-border p-8 text-center">
					<p className="text-sm text-text-light">Secção de documentos em desenvolvimento.</p>
					<p className="text-xs text-text-light mt-1">
						Em breve: Cartão de Cidadão, fichas médicas e outros documentos.
					</p>
					<button
						type="button"
						disabled
						className="mt-4 rounded-lg border border-border px-4 py-2 text-sm font-medium text-text-light opacity-50 cursor-not-allowed"
					>
						Carregar documento (em breve)
					</button>
				</div>
			</Section>

			{/* Payments */}
			<Section title="Pagamentos">
				<AthletePaymentsSection athleteId={athleteId} />
			</Section>

			{showDeleteDialog && (
				<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
					<div className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg">
						<h3 className="font-heading text-lg font-semibold text-gray-800">Eliminar atleta</h3>
						<p className="mt-3 text-sm text-text-light">
							Tem a certeza que pretende eliminar o atleta <strong>{athlete.name}</strong>?
						</p>
						<div className="mt-5 flex justify-end gap-3">
							<button
								type="button"
								onClick={() => setShowDeleteDialog(false)}
								className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-text hover:bg-bg-light cursor-pointer"
							>
								Cancelar
							</button>
							<button
								type="button"
								onClick={handleDelete}
								disabled={deleting}
								className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
							>
								{deleting ? "A eliminar..." : "Eliminar"}
							</button>
						</div>
					</div>
				</div>
			)}
			{siblingConfirm && (
				<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
					<div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-lg">
						<h3 className="font-heading text-lg font-semibold text-gray-800">
							{siblingConfirm.action === "link" ? "Ligar irmão/ã" : "Remover ligação"}
						</h3>
						<p className="mt-3 text-sm text-text-light">
							{siblingConfirm.action === "link" ? (
								<>
									Tem a certeza que pretende ligar <strong>{siblingConfirm.siblingName}</strong>{" "}
									como irmão/ã de <strong>{athlete.name}</strong>?
								</>
							) : (
								<>
									Tem a certeza que pretende remover a ligação de irmão/ã com{" "}
									<strong>{siblingConfirm.siblingName}</strong>?
								</>
							)}
						</p>
						<div className="mt-5 flex justify-end gap-3">
							<button
								type="button"
								onClick={() => setSiblingConfirm(null)}
								className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-text hover:bg-bg-light cursor-pointer"
							>
								Cancelar
							</button>
							<button
								type="button"
								onClick={confirmSiblingAction}
								className={
									siblingConfirm.action === "link"
										? "rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark cursor-pointer"
										: "rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 cursor-pointer"
								}
							>
								{siblingConfirm.action === "link" ? "Ligar" : "Remover"}
							</button>
						</div>
					</div>
				</div>
			)}
			{showModelo2Picker && (
				<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
					<div className="w-full max-w-xs rounded-xl bg-white p-6 shadow-lg">
						<h3 className="font-heading text-base font-semibold text-gray-800 mb-4">Modelo 2</h3>
						<div className="flex flex-col gap-2">
							<button
								type="button"
								onClick={() => {
									setShowModelo2Picker(false);
									handleModelo2("print");
								}}
								className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-text hover:bg-bg-light cursor-pointer"
							>
								Imprimir
							</button>
							<button
								type="button"
								onClick={() => {
									setShowModelo2Picker(false);
									handleModelo2("download");
								}}
								className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90 cursor-pointer"
							>
								Descarregar PDF
							</button>
							<button
								type="button"
								onClick={() => setShowModelo2Picker(false)}
								className="mt-1 text-sm text-text-light hover:text-text cursor-pointer"
							>
								Cancelar
							</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}

// --- Reusable form components ---

function Section({ title, children }: { title: string; children: React.ReactNode }) {
	return (
		<div className="mb-8">
			<h2 className="text-lg font-semibold text-gray-800 mb-4 pb-2 border-b border-border">
				{title}
			</h2>
			{children}
		</div>
	);
}

function Field({
	label,
	value,
	type = "text",
	required,
	editing,
	onChange,
	maxLength,
	digitsOnly,
	validate,
	errorMessage,
}: {
	label: string;
	value: string;
	type?: string;
	required?: boolean;
	editing: boolean;
	onChange: (value: string) => void;
	maxLength?: number;
	digitsOnly?: boolean;
	validate?: (v: string) => boolean;
	errorMessage?: string;
}) {
	if (!editing) {
		return (
			<div>
				<p className="text-xs font-medium text-text-light mb-1">{label}</p>
				<p className="text-sm text-gray-800">
					{type === "date" && value ? new Date(value).toLocaleDateString("pt-PT") : value || "—"}
				</p>
			</div>
		);
	}

	const showError = value && validate && !validate(value);

	return (
		<div>
			<label className="text-xs font-medium text-text-light mb-1 block">
				{label}
				{required && <span className="text-primary ml-0.5">*</span>}
				<input
					type={type}
					value={value}
					onChange={(e) =>
						onChange(digitsOnly ? e.target.value.replace(/\D/g, "") : e.target.value)
					}
					inputMode={digitsOnly ? "numeric" : undefined}
					maxLength={maxLength}
					className={`mt-1 w-full rounded border bg-white px-3 py-1.5 text-sm font-normal text-gray-800 focus:border-primary focus:outline-none ${showError ? "border-red-400" : "border-border"}`}
				/>
			</label>
			{showError && errorMessage && (
				<span className="mt-1 block text-xs text-red-500">{errorMessage}</span>
			)}
		</div>
	);
}

function SelectField({
	label,
	value,
	options,
	nullable,
	nullLabel,
	displayValue,
	required,
	editing,
	onChange,
}: {
	label: string;
	value: string;
	options: { value: string; label: string }[];
	nullable?: boolean;
	nullLabel?: string;
	displayValue?: string;
	required?: boolean;
	editing: boolean;
	onChange: (value: string) => void;
}) {
	if (!editing) {
		const display = displayValue ?? options.find((o) => o.value === value)?.label ?? value;
		return (
			<div>
				<p className="text-xs font-medium text-text-light mb-1">{label}</p>
				<p className="text-sm text-gray-800">{display || "—"}</p>
			</div>
		);
	}

	return (
		<div>
			<label className="text-xs font-medium text-text-light mb-1 block">
				{label}
				{required && <span className="text-primary ml-0.5">*</span>}
				<select
					value={value}
					onChange={(e) => onChange(e.target.value)}
					className="mt-1 w-full rounded border border-border bg-white px-3 py-1.5 text-sm font-normal text-gray-800 focus:border-primary focus:outline-none"
				>
					{nullable && <option value="">{nullLabel ?? "—"}</option>}
					{options.map((o) => (
						<option key={o.value} value={o.value}>
							{o.label}
						</option>
					))}
				</select>
			</label>
		</div>
	);
}

function CheckboxField({
	label,
	checked,
	editing,
	onChange,
}: {
	label: string;
	checked: boolean;
	editing: boolean;
	onChange: (value: boolean) => void;
}) {
	if (!editing) {
		return (
			<div>
				<p className="text-xs font-medium text-text-light mb-1">{label}</p>
				<p className="text-sm text-gray-800">{checked ? "Sim" : "Não"}</p>
			</div>
		);
	}

	return (
		<div className="flex items-center gap-2 pt-5">
			<label className="flex items-center gap-2 text-sm text-gray-800 cursor-pointer">
				<input
					type="checkbox"
					checked={checked}
					onChange={(e) => onChange(e.target.checked)}
					className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
				/>
				{label}
			</label>
		</div>
	);
}
