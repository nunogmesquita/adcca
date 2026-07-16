import { useEffect, useState } from "react";
import {
	type CreateAdminEnrollmentRequest,
	createAdminEnrollment,
	type EnrollmentSubmissionAdmin,
	fetchLevels,
	type Level,
	updateAdminEnrollment,
} from "../../../api/admin";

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
		<div>
			<h1 className="font-heading text-2xl font-semibold text-gray-800">
				{isEdit ? "Editar inscrição" : "Criar inscrição"}
			</h1>
			<p className="mt-1 text-sm text-text-light">Época: {season}</p>

			<form onSubmit={handleSubmit} className="mt-6 max-w-3xl space-y-6">
				{/* Athlete section */}
				<fieldset className="rounded-lg border border-border p-4">
					<legend className="px-2 text-sm font-semibold text-gray-800">Atleta</legend>
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
						<div>
							<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="athleteName">
								Nome *
							</label>
							<input
								id="athleteName"
								type="text"
								value={athleteName}
								onChange={(e) => setAthleteName(e.target.value)}
								className="form-input"
								required
							/>
						</div>
						<div>
							<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="birthDate">
								Nascimento *
							</label>
							<input
								id="birthDate"
								type="date"
								value={birthDate}
								onChange={(e) => setBirthDate(e.target.value)}
								className="form-input"
								required
							/>
						</div>
						<div>
							<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="gender">
								Género *
							</label>
							<select
								id="gender"
								value={gender}
								onChange={(e) => setGender(e.target.value)}
								className="form-input"
								required
							>
								<option value="">Selecionar...</option>
								{GENDERS.map((g) => (
									<option key={g.key} value={g.key}>
										{g.label}
									</option>
								))}
							</select>
						</div>
						<div>
							<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="schoolYear">
								Ano escolar
							</label>
							<select
								id="schoolYear"
								value={schoolYear}
								onChange={(e) => setSchoolYear(e.target.value)}
								className="form-input"
							>
								<option value="">Selecionar...</option>
								{SCHOOL_YEARS.map((sy) => (
									<option key={sy.key} value={sy.key}>
										{sy.label}
									</option>
								))}
							</select>
						</div>
						<div>
							<label
								className="mb-1 block text-sm font-medium text-gray-800"
								htmlFor="athletePhone"
							>
								Contacto
							</label>
							<input
								id="athletePhone"
								type="text"
								value={athletePhone}
								onChange={(e) => setAthletePhone(e.target.value)}
								className="form-input"
								maxLength={9}
							/>
						</div>
						<div>
							<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="athleteNif">
								NIF
							</label>
							<input
								id="athleteNif"
								type="text"
								value={athleteNif}
								onChange={(e) => setAthleteNif(e.target.value)}
								className="form-input"
								maxLength={9}
								pattern="^$|^[1-9]\d{8}$"
								title="NIF deve ter 9 dígitos e não começar por 0"
							/>
						</div>
						<div>
							<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="athleteCc">
								CC
							</label>
							<input
								id="athleteCc"
								type="text"
								value={athleteCc}
								onChange={(e) => setAthleteCc(e.target.value)}
								className="form-input"
								maxLength={12}
							/>
						</div>
						<div>
							<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="athleteNiss">
								NISS
							</label>
							<input
								id="athleteNiss"
								type="text"
								value={athleteNiss}
								onChange={(e) => setAthleteNiss(e.target.value)}
								className="form-input"
								maxLength={11}
							/>
						</div>
						<div>
							<label
								className="mb-1 block text-sm font-medium text-gray-800"
								htmlFor="healthNumber"
							>
								N.º Utente
							</label>
							<input
								id="healthNumber"
								type="text"
								value={healthNumber}
								onChange={(e) => setHealthNumber(e.target.value)}
								className="form-input"
								maxLength={9}
							/>
						</div>
						<div className="sm:col-span-2">
							<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="address">
								Morada
							</label>
							<input
								id="address"
								type="text"
								value={address}
								onChange={(e) => setAddress(e.target.value)}
								className="form-input"
							/>
						</div>
						<div>
							<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="zipCode">
								Código Postal
							</label>
							<input
								id="zipCode"
								type="text"
								value={zipCode}
								onChange={(e) => setZipCode(e.target.value)}
								className="form-input"
								maxLength={8}
								pattern="^\d{4}-\d{3}$"
								title="Código postal no formato 0000-000"
							/>
						</div>
						<div>
							<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="city">
								Localidade
							</label>
							<input
								id="city"
								type="text"
								value={city}
								onChange={(e) => setCity(e.target.value)}
								className="form-input"
								maxLength={100}
							/>
						</div>
						<div>
							<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="height">
								Altura (cm)
							</label>
							<input
								id="height"
								type="number"
								value={height}
								onChange={(e) => setHeight(e.target.value)}
								className="form-input"
								min={1}
							/>
						</div>
						<div>
							<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="weight">
								Peso (kg)
							</label>
							<input
								id="weight"
								type="number"
								value={weight}
								onChange={(e) => setWeight(e.target.value)}
								className="form-input"
								min={1}
							/>
						</div>
						<div className="flex items-center gap-2 pt-6">
							<input
								id="isCaldinhasStudent"
								type="checkbox"
								checked={isCaldinhasStudent}
								onChange={(e) => setIsCaldinhasStudent(e.target.checked)}
								className="h-4 w-4 rounded border-border text-primary"
							/>
							<label className="text-sm font-medium text-gray-800" htmlFor="isCaldinhasStudent">
								Aluno das Caldinhas
							</label>
						</div>
					</div>
				</fieldset>

				{/* Parent section */}
				<fieldset className="rounded-lg border border-border p-4">
					<legend className="px-2 text-sm font-semibold text-gray-800">
						Encarregado de Educação
					</legend>
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
						<div>
							<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="parentName">
								Nome *
							</label>
							<input
								id="parentName"
								type="text"
								value={parentName}
								onChange={(e) => setParentName(e.target.value)}
								className="form-input"
								required
							/>
						</div>
						<div>
							<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="parentEmail">
								Email *
							</label>
							<input
								id="parentEmail"
								type="email"
								value={parentEmail}
								onChange={(e) => setParentEmail(e.target.value)}
								className="form-input"
								required
							/>
						</div>
						<div>
							<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="parentPhone">
								Contacto *
							</label>
							<input
								id="parentPhone"
								type="text"
								value={parentPhone}
								onChange={(e) => setParentPhone(e.target.value)}
								className="form-input"
								maxLength={9}
								required
							/>
						</div>
						<div>
							<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="relation">
								Parentesco *
							</label>
							<select
								id="relation"
								value={relation}
								onChange={(e) => setRelation(e.target.value)}
								className="form-input"
								required
							>
								{RELATIONS.map((r) => (
									<option key={r.key} value={r.key}>
										{r.label}
									</option>
								))}
							</select>
						</div>
						<div>
							<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="parentNif">
								NIF
							</label>
							<input
								id="parentNif"
								type="text"
								value={parentNif}
								onChange={(e) => setParentNif(e.target.value)}
								className="form-input"
								maxLength={9}
								pattern="^$|^[1-9]\d{8}$"
								title="NIF deve ter 9 dígitos e não começar por 0"
							/>
						</div>
						<div>
							<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="parentCc">
								CC
							</label>
							<input
								id="parentCc"
								type="text"
								value={parentCc}
								onChange={(e) => setParentCc(e.target.value)}
								className="form-input"
								maxLength={12}
							/>
						</div>
						<div className="flex items-center gap-2 pt-6">
							<input
								id="whatsAppConsent"
								type="checkbox"
								checked={whatsAppConsent}
								onChange={(e) => setWhatsAppConsent(e.target.checked)}
								className="h-4 w-4 rounded border-border text-primary"
							/>
							<label className="text-sm font-medium text-gray-800" htmlFor="whatsAppConsent">
								Consentimento WhatsApp
							</label>
						</div>
					</div>
				</fieldset>

				{/* Selections section */}
				<fieldset className="rounded-lg border border-border p-4">
					<legend className="px-2 text-sm font-semibold text-gray-800">Atividades</legend>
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
				</fieldset>

				{/* Flags */}
				<fieldset className="rounded-lg border border-border p-4">
					<legend className="px-2 text-sm font-semibold text-gray-800">
						Informações adicionais
					</legend>
					<div className="flex flex-wrap gap-6">
						<label className="flex items-center gap-2 text-sm font-medium text-gray-800">
							<input
								type="checkbox"
								checked={hasSibling}
								onChange={(e) => setHasSibling(e.target.checked)}
								className="h-4 w-4 rounded border-border text-primary"
							/>
							Irmão inscrito
						</label>
						<label className="flex items-center gap-2 text-sm font-medium text-gray-800">
							<input
								type="checkbox"
								checked={isCoachChild}
								onChange={(e) => setIsCoachChild(e.target.checked)}
								className="h-4 w-4 rounded border-border text-primary"
							/>
							Filho de treinador
						</label>
					</div>
					<div className="mt-4">
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="observations">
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
				</fieldset>

				{/* Actions */}
				{error && (
					<div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">
						{error}
					</div>
				)}

				<div className="flex gap-3">
					<button
						type="submit"
						disabled={loading}
						className="rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-50 cursor-pointer"
					>
						{loading ? "A guardar..." : isEdit ? "Guardar alterações" : "Criar inscrição"}
					</button>
					<button
						type="button"
						onClick={onCancel}
						className="rounded-lg border border-border px-5 py-2 text-sm font-medium text-text hover:bg-bg-light cursor-pointer"
					>
						Cancelar
					</button>
				</div>
			</form>
		</div>
	);
}
