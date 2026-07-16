import { useEffect, useState } from "react";
import {
	type CreateAdminEnrollmentRequest,
	createAdminEnrollment,
	deleteAdminEnrollment,
	type EnrollmentSubmissionAdmin,
	fetchLevels,
	type Level,
	updateAdminEnrollment,
} from "../../../api/admin";
import { formatSchoolYear } from "../../../utils/schoolYear";
import { validateCc, validateNif } from "../../enrollment/enrollment.utils";
import { EnrollmentDeleteDialog } from "./EnrollmentDeleteDialog";

const GENDERS = [
	{ key: "M", label: "Masculino" },
	{ key: "F", label: "Feminino" },
];

const SPORTS = [
	{ key: "FUTSAL", label: "Futsal" },
	{ key: "VOLEIBOL", label: "Voleibol" },
	{ key: "XADREZ", label: "Xadrez" },
	{ key: "DANCA_CRIATIVA", label: "Dança Criativa" },
	{ key: "GINASTICA", label: "Ginástica" },
	{ key: "ADAPT_MEIO_AQUATICO", label: "Adapt. Meio Aquático" },
	{ key: "PATINAGEM", label: "Patinagem" },
	{ key: "TENIS", label: "Ténis" },
	{ key: "KARATE", label: "Karaté" },
];

const RELATIONS = [
	{ key: "PAI", label: "Pai" },
	{ key: "MAE", label: "Mãe" },
	{ key: "TUTOR", label: "Tutor/a legal" },
	{ key: "OUTRO", label: "Outro" },
];

const SCHOOL_YEARS = [
	{ key: "VERDINHOS", label: "Verdinhos" },
	{ key: "VERDES", label: "Verdes" },
	{ key: "LARANJAS", label: "Laranjas" },
	{ key: "AMARELOS", label: "Amarelos" },
	{ key: "AZUIS", label: "Azuis" },
	{ key: "VERMELHOS", label: "Vermelhos" },
	{ key: "ANO_1", label: "1.º Ano" },
	{ key: "ANO_2", label: "2.º Ano" },
	{ key: "ANO_3", label: "3.º Ano" },
	{ key: "ANO_4", label: "4.º Ano" },
	{ key: "ANO_5", label: "5.º Ano" },
	{ key: "ANO_6", label: "6.º Ano" },
	{ key: "ANO_7", label: "7.º Ano" },
	{ key: "ANO_8", label: "8.º Ano" },
	{ key: "ANO_9", label: "9.º Ano" },
	{ key: "ANO_10", label: "10.º Ano" },
	{ key: "ANO_11", label: "11.º Ano" },
	{ key: "ANO_12", label: "12.º Ano" },
	{ key: "ANO_FAC_1", label: "1.º Ano Faculdade" },
];

interface SelectionEntry {
	id: string;
	sport: string;
	levelGroup: string;
}

interface EnrollmentFormProps {
	season: string;
	enrollment: EnrollmentSubmissionAdmin | null;
	onSave: () => void;
	onCancel: () => void;
}

export function EnrollmentForm({ season, enrollment, onSave, onCancel }: EnrollmentFormProps) {
	const isEdit = !!enrollment;
	const [editing, setEditing] = useState(!isEdit);
	const [showDeleteDialog, setShowDeleteDialog] = useState(false);

	// Athlete fields
	const [athleteName, setAthleteName] = useState(enrollment?.athlete.name ?? "");
	const [birthDate, setBirthDate] = useState(enrollment?.athlete.birthDate ?? "");
	const [gender, setGender] = useState(enrollment?.athlete.gender ?? "");
	const [schoolYear, setSchoolYear] = useState(enrollment?.athlete.schoolYear ?? "");
	const [athleteNif, setAthleteNif] = useState(enrollment?.athlete.nif ?? "");
	const [athleteCc, setAthleteCc] = useState(enrollment?.athlete.cc ?? "");
	const [athleteNiss, setAthleteNiss] = useState(enrollment?.athlete.niss ?? "");
	const [healthNumber, setHealthNumber] = useState(enrollment?.athlete.healthNumber ?? "");
	const [address, setAddress] = useState(enrollment?.athlete.address ?? "");
	const [zipCode, setZipCode] = useState(enrollment?.athlete.zipCode ?? "");
	const [city, setCity] = useState(enrollment?.athlete.city ?? "");
	const [athletePhone, setAthletePhone] = useState(enrollment?.athlete.phone ?? "");
	const [height, setHeight] = useState(enrollment?.athlete.height?.toString() ?? "");
	const [weight, setWeight] = useState(enrollment?.athlete.weight?.toString() ?? "");
	const [isCaldinhasStudent, setIsCaldinhasStudent] = useState(
		enrollment?.athlete.isCaldinhasStudent ?? false,
	);

	// Parent fields
	const [parentName, setParentName] = useState(enrollment?.parentName ?? "");
	const [parentEmail, setParentEmail] = useState(enrollment?.parentEmail ?? "");
	const [parentPhone, setParentPhone] = useState("");
	const [parentNif, setParentNif] = useState("");
	const [parentCc, setParentCc] = useState("");
	const [relation, setRelation] = useState("PAI");
	const [whatsAppConsent, setWhatsAppConsent] = useState(false);

	// Selections
	const [selections, setSelections] = useState<SelectionEntry[]>(
		enrollment?.selections.map((s) => ({
			id: crypto.randomUUID(),
			sport: s.sportKey,
			levelGroup: s.levelGroup,
		})) ?? [{ id: crypto.randomUUID(), sport: "", levelGroup: "" }],
	);

	// Submission flags
	const [hasSibling, setHasSibling] = useState(enrollment?.hasSibling ?? false);
	const [isCoachChild, setIsCoachChild] = useState(enrollment?.isCoachChild ?? false);
	const [observations, setObservations] = useState("");

	// Levels for selecting level groups
	const [levels, setLevels] = useState<Level[]>([]);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		fetchLevels().then(setLevels);
	}, []);

	async function handleDelete() {
		if (!enrollment) return;
		try {
			await deleteAdminEnrollment(enrollment.id);
			onSave();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao eliminar inscrição");
			setShowDeleteDialog(false);
		}
	}

	function resetFields() {
		setAthleteName(enrollment?.athlete.name ?? "");
		setBirthDate(enrollment?.athlete.birthDate ?? "");
		setGender(enrollment?.athlete.gender ?? "");
		setSchoolYear(enrollment?.athlete.schoolYear ?? "");
		setAthleteNif(enrollment?.athlete.nif ?? "");
		setAthleteCc(enrollment?.athlete.cc ?? "");
		setAthleteNiss(enrollment?.athlete.niss ?? "");
		setHealthNumber(enrollment?.athlete.healthNumber ?? "");
		setAddress(enrollment?.athlete.address ?? "");
		setZipCode(enrollment?.athlete.zipCode ?? "");
		setCity(enrollment?.athlete.city ?? "");
		setAthletePhone(enrollment?.athlete.phone ?? "");
		setHeight(enrollment?.athlete.height?.toString() ?? "");
		setWeight(enrollment?.athlete.weight?.toString() ?? "");
		setIsCaldinhasStudent(enrollment?.athlete.isCaldinhasStudent ?? false);
		setParentName(enrollment?.parentName ?? "");
		setParentEmail(enrollment?.parentEmail ?? "");
		setHasSibling(enrollment?.hasSibling ?? false);
		setIsCoachChild(enrollment?.isCoachChild ?? false);
		setSelections(
			enrollment?.selections.map((s) => ({
				id: crypto.randomUUID(),
				sport: s.sportKey,
				levelGroup: s.levelGroup,
			})) ?? [{ id: crypto.randomUUID(), sport: "", levelGroup: "" }],
		);
	}

	function handleCancelEdit() {
		resetFields();
		setEditing(false);
		setError(null);
	}

	function addSelection() {
		setSelections([...selections, { id: crypto.randomUUID(), sport: "", levelGroup: "" }]);
	}

	function removeSelection(index: number) {
		if (selections.length > 1) {
			setSelections(selections.filter((_, i) => i !== index));
		}
	}

	function updateSelection(index: number, field: keyof SelectionEntry, value: string) {
		setSelections((prev) => {
			const updated = [...prev];
			const current = updated[index];
			if (current) {
				updated[index] = { ...current, [field]: value };
			}
			return updated;
		});
	}

	function getLevelGroupsForSport(sport: string): string[] {
		const sportLevels = levels.filter((l) => l.sportKey === sport);
		const groups = new Set(sportLevels.map((l) => l.groupKey));
		return [...groups];
	}

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		setLoading(true);
		setError(null);

		const request: CreateAdminEnrollmentRequest = {
			athlete: {
				name: athleteName,
				birthDate: birthDate,
				gender: gender,
				schoolYear: schoolYear || undefined,
				nif: athleteNif || undefined,
				cc: athleteCc || undefined,
				niss: athleteNiss || undefined,
				healthNumber: healthNumber || undefined,
				address: address || undefined,
				zipCode: zipCode || undefined,
				city: city || undefined,
				phone: athletePhone || undefined,
				height: height ? Number.parseInt(height, 10) : undefined,
				weight: weight ? Number.parseInt(weight, 10) : undefined,
				isCaldinhasStudent,
			},
			parent: {
				name: parentName,
				email: parentEmail,
				phone: parentPhone,
				nif: parentNif || undefined,
				cc: parentCc || undefined,
				relation,
				whatsAppConsent,
			},
			selections: selections.filter((s) => s.sport && s.levelGroup),
			hasSibling,
			isCoachChild,
			observations: observations || undefined,
		};

		try {
			if (isEdit) {
				await updateAdminEnrollment(enrollment.id, request);
			} else {
				await createAdminEnrollment(request, season);
			}
			onSave();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao guardar inscrição");
		} finally {
			setLoading(false);
		}
	}

	return (
		<div className="max-w-4xl">
			{/* Back + Actions */}
			<div className="flex items-center justify-between mb-6">
				<button
					type="button"
					onClick={onCancel}
					className="text-sm text-primary hover:underline cursor-pointer"
				>
					← Voltar às inscrições
				</button>
				{isEdit && !editing ? (
					<div className="flex gap-2">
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
				) : isEdit && editing ? (
					<div className="flex gap-2">
						<button
							type="button"
							onClick={handleCancelEdit}
							className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-text-light hover:text-text cursor-pointer"
						>
							Cancelar
						</button>
						<button
							type="submit"
							form="enrollment-form"
							disabled={loading}
							className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-50 cursor-pointer"
						>
							{loading ? "A guardar..." : "Guardar"}
						</button>
					</div>
				) : null}
			</div>

			{isEdit && (
				<div className="mb-8">
					<h1 className="text-2xl font-semibold text-gray-800">{enrollment.athlete.name}</h1>
					<p className="text-sm text-text-light mt-1">
						{enrollment.athlete.gender === "M" ? "Masculino" : "Feminino"} ·{" "}
						{new Date(enrollment.athlete.birthDate).toLocaleDateString("pt-PT")} ·{" "}
						{formatSchoolYear(enrollment.athlete.schoolYear) || "Sem ano escolar"}
					</p>
					<p className="text-xs text-text-light mt-1">
						Inscrito em {new Date(enrollment.createdAt).toLocaleDateString("pt-PT")} · Época:{" "}
						{season}
					</p>
				</div>
			)}

			{!isEdit && (
				<div className="mb-6">
					<h1 className="font-heading text-2xl font-semibold text-gray-800">Criar inscrição</h1>
					<p className="mt-1 text-sm text-text-light">Época: {season}</p>
				</div>
			)}

			{error && (
				<div className="mb-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">
					{error}
				</div>
			)}

			<form id="enrollment-form" onSubmit={handleSubmit} className="space-y-8">
				{/* Athlete section */}
				<Section title="Atleta">
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
						<Field
							label="Nome"
							value={athleteName}
							editing={editing}
							onChange={setAthleteName}
							required
						/>
						<Field
							label="Nascimento"
							value={birthDate}
							type="date"
							editing={editing}
							onChange={setBirthDate}
							required
						/>
						<SelectField
							label="Género"
							value={gender}
							options={GENDERS.map((g) => ({ value: g.key, label: g.label }))}
							editing={editing}
							onChange={setGender}
							required
						/>
						<SelectField
							label="Ano escolar"
							value={schoolYear}
							options={SCHOOL_YEARS.map((sy) => ({ value: sy.key, label: sy.label }))}
							editing={editing}
							onChange={setSchoolYear}
							placeholder="Selecionar..."
						/>
						<Field
							label="Contacto"
							value={athletePhone}
							editing={editing}
							onChange={setAthletePhone}
							maxLength={9}
							digitsOnly
							validate={(v) => /^9\d{8}$/.test(v)}
							errorMessage="Contacto inválido (9 dígitos, começando por 9)"
						/>
						<Field
							label="NIF"
							value={athleteNif}
							editing={editing}
							onChange={setAthleteNif}
							maxLength={9}
							digitsOnly
							validate={validateNif}
							errorMessage="NIF inválido"
						/>
						<Field
							label="CC"
							value={athleteCc}
							editing={editing}
							onChange={setAthleteCc}
							maxLength={13}
							validate={validateCc}
							errorMessage="N.º CC inválido"
						/>
						<Field
							label="NISS"
							value={athleteNiss}
							editing={editing}
							onChange={setAthleteNiss}
							maxLength={11}
							digitsOnly
							validate={(v) => /^\d{11}$/.test(v)}
							errorMessage="NISS inválido (11 dígitos)"
						/>
						<Field
							label="N.º Utente"
							value={healthNumber}
							editing={editing}
							onChange={setHealthNumber}
							maxLength={9}
							digitsOnly
							validate={(v) => /^\d{9}$/.test(v)}
							errorMessage="N.º Utente inválido (9 dígitos)"
						/>
						<Field
							label="Morada"
							value={address}
							editing={editing}
							onChange={setAddress}
							colSpan={2}
						/>
						<Field
							label="Código Postal"
							value={zipCode}
							editing={editing}
							onChange={setZipCode}
							maxLength={8}
						/>
						<Field label="Localidade" value={city} editing={editing} onChange={setCity} />
						<Field
							label="Altura (cm)"
							value={height}
							type="number"
							editing={editing}
							onChange={setHeight}
						/>
						<Field
							label="Peso (kg)"
							value={weight}
							type="number"
							editing={editing}
							onChange={setWeight}
						/>
						<CheckboxField
							label="Aluno das Caldinhas"
							checked={isCaldinhasStudent}
							editing={editing}
							onChange={setIsCaldinhasStudent}
						/>
					</div>
				</Section>

				{/* Parent section */}
				<Section title="Encarregado de Educação">
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
						<Field
							label="Nome"
							value={parentName}
							editing={editing}
							onChange={setParentName}
							required
						/>
						<Field
							label="Email"
							value={parentEmail}
							type="email"
							editing={editing}
							onChange={setParentEmail}
							required
						/>
						<Field
							label="Contacto"
							value={parentPhone}
							editing={editing}
							onChange={setParentPhone}
							maxLength={9}
							digitsOnly
							validate={(v) => /^9\d{8}$/.test(v)}
							errorMessage="Contacto inválido (9 dígitos, começando por 9)"
							required
						/>
						<SelectField
							label="Parentesco"
							value={relation}
							options={RELATIONS.map((r) => ({ value: r.key, label: r.label }))}
							editing={editing}
							onChange={setRelation}
							required
						/>
						<Field
							label="NIF"
							value={parentNif}
							editing={editing}
							onChange={setParentNif}
							maxLength={9}
							digitsOnly
							validate={validateNif}
							errorMessage="NIF inválido"
						/>
						<Field
							label="CC"
							value={parentCc}
							editing={editing}
							onChange={setParentCc}
							maxLength={13}
							validate={validateCc}
							errorMessage="N.º CC inválido"
						/>
						<CheckboxField
							label="Consentimento WhatsApp"
							checked={whatsAppConsent}
							editing={editing}
							onChange={setWhatsAppConsent}
						/>
					</div>
				</Section>

				{/* Selections section */}
				<Section title="Atividades">
					{!editing ? (
						<div className="flex flex-wrap gap-2">
							{selections.map((sel) => (
								<span
									key={sel.id}
									className="rounded bg-primary/10 px-2 py-1 text-sm font-medium text-primary"
								>
									{SPORTS.find((s) => s.key === sel.sport)?.label ?? sel.sport} — {sel.levelGroup}
								</span>
							))}
						</div>
					) : (
						<div className="space-y-3">
							{selections.map((sel, index) => (
								<div key={sel.id} className="flex items-end gap-3">
									<div className="flex-1">
										<label
											className="mb-1 block text-sm font-medium text-gray-800"
											htmlFor={`sport-${index}`}
										>
											Modalidade *
										</label>
										<select
											id={`sport-${index}`}
											value={sel.sport}
											onChange={(e) => {
												updateSelection(index, "sport", e.target.value);
												updateSelection(index, "levelGroup", "");
											}}
											className="form-input"
											required
										>
											<option value="">Selecionar...</option>
											{SPORTS.map((s) => (
												<option key={s.key} value={s.key}>
													{s.label}
												</option>
											))}
										</select>
									</div>
									<div className="flex-1">
										<label
											className="mb-1 block text-sm font-medium text-gray-800"
											htmlFor={`levelGroup-${index}`}
										>
											Escalão *
										</label>
										<select
											id={`levelGroup-${index}`}
											value={sel.levelGroup}
											onChange={(e) => updateSelection(index, "levelGroup", e.target.value)}
											className="form-input"
											required
										>
											<option value="">Selecionar...</option>
											{getLevelGroupsForSport(sel.sport).map((g) => (
												<option key={g} value={g}>
													{g}
												</option>
											))}
										</select>
									</div>
									{selections.length > 1 && (
										<button
											type="button"
											onClick={() => removeSelection(index)}
											className="mb-0.5 rounded border border-border px-2 py-1.5 text-xs text-primary hover:bg-bg-light cursor-pointer"
											title="Remover"
										>
											✕
										</button>
									)}
								</div>
							))}
							<button
								type="button"
								onClick={addSelection}
								className="rounded border border-border px-3 py-1.5 text-xs font-medium text-text hover:bg-bg-light cursor-pointer"
							>
								+ Adicionar atividade
							</button>
						</div>
					)}
				</Section>

				{/* Flags */}
				<Section title="Informações adicionais">
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
						<CheckboxField
							label="Irmão inscrito"
							checked={hasSibling}
							editing={editing}
							onChange={setHasSibling}
						/>
						<CheckboxField
							label="Filho de treinador"
							checked={isCoachChild}
							editing={editing}
							onChange={setIsCoachChild}
						/>
					</div>
					{editing && (
						<div className="mt-4">
							<label
								className="mb-1 block text-sm font-medium text-gray-800"
								htmlFor="observations"
							>
								Observações
							</label>
							<textarea
								id="observations"
								value={observations}
								onChange={(e) => setObservations(e.target.value)}
								className="form-input min-h-[80px] resize-y"
								maxLength={2000}
							/>
						</div>
					)}
				</Section>

				{/* Actions for create mode */}
				{!isEdit && (
					<div className="flex gap-3">
						<button
							type="submit"
							disabled={loading}
							className="rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-50 cursor-pointer"
						>
							{loading ? "A guardar..." : "Criar inscrição"}
						</button>
						<button
							type="button"
							onClick={onCancel}
							className="rounded-lg border border-border px-5 py-2 text-sm font-medium text-text hover:bg-bg-light cursor-pointer"
						>
							Cancelar
						</button>
					</div>
				)}
			</form>

			{showDeleteDialog && enrollment && (
				<EnrollmentDeleteDialog
					enrollment={enrollment}
					onConfirm={handleDelete}
					onCancel={() => setShowDeleteDialog(false)}
				/>
			)}
		</div>
	);
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
	return (
		<div className="mb-2">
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
	digitsOnly,
	editing,
	onChange,
	maxLength,
	validate,
	errorMessage,
	colSpan,
}: {
	label: string;
	value: string;
	type?: string;
	required?: boolean;
	digitsOnly?: boolean;
	editing: boolean;
	onChange: (value: string) => void;
	maxLength?: number;
	validate?: (v: string) => boolean;
	errorMessage?: string;
	colSpan?: number;
}) {
	const spanClass = colSpan === 2 ? "sm:col-span-2" : "";
	const showError = value && validate && !validate(value);

	if (!editing) {
		return (
			<div className={spanClass}>
				<p className="text-xs font-medium text-text-light mb-1">{label}</p>
				<p className="text-sm text-gray-800">
					{type === "date" && value ? new Date(value).toLocaleDateString("pt-PT") : value || "—"}
				</p>
			</div>
		);
	}

	return (
		<div className={spanClass}>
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
	required,
	editing,
	onChange,
	placeholder,
}: {
	label: string;
	value: string;
	options: { value: string; label: string }[];
	required?: boolean;
	editing: boolean;
	onChange: (value: string) => void;
	placeholder?: string;
}) {
	if (!editing) {
		const displayLabel = options.find((o) => o.value === value)?.label ?? value;
		return (
			<div>
				<p className="text-xs font-medium text-text-light mb-1">{label}</p>
				<p className="text-sm text-gray-800">{displayLabel || "—"}</p>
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
					{placeholder && <option value="">{placeholder}</option>}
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
