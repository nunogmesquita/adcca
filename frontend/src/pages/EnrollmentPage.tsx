import { useEffect, useMemo, useRef, useState } from "react";
import type { ActivityResponse } from "../api/client";
import { useActivities } from "../hooks/useActivities";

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

const HOOPI_SCHOOL_KEYS = ["ANO_1", "ANO_2", "ANO_3", "ANO_4", "ANO_5", "ANO_6"];

const HOOPI_INFO = `O projeto Hoopi destina-se aos alunos 1º e 2ºCEB.
O modelo adotado nas atividades Hoopi, permite que os alunos tenham em cada sessão:
- Uma breve explicação da atividade;
- Uma atividade física/desportiva/lúdica;
- Um momento de reflexão sobre a atividade e os aspetos fundamentais, trabalhados na mesma;
- Um desafio para a semana, de acordo com as características da atividade;

O valor da frequência mensal nas atividades (fidelização mínima de um período letivo) é de 25€.

Estas atividades destinam-se aos alunos do 1º e 2º CEB e cada uma delas terá o limite mínimo e máximo de inscrições, consoante a natureza da própria atividade.
Para a seleção dos alunos, será tida em conta a ordem de inscrição.

Obrigado!`;

const PT_NIF_REGEX = /^[1-9]\d{8}$/;

function validateNif(nif: string): boolean {
	if (!PT_NIF_REGEX.test(nif)) return false;
	const digits = nif.split("").map(Number);
	const checksum = digits.slice(0, 8).reduce((sum, d, i) => sum + d * (9 - i), 0);
	const remainder = checksum % 11;
	const checkDigit = remainder < 2 ? 0 : 11 - remainder;
	return digits[8] === checkDigit;
}

type Step = "type" | "athlete" | "activities" | "extra" | "parent" | "uploads" | "summary";

const STEPS: Step[] = ["type", "athlete", "activities", "extra", "parent", "uploads", "summary"];

export function EnrollmentPage() {
	const [step, setStepRaw] = useState<Step>("type");
	const [maxStepIdx, setMaxStepIdx] = useState(0);
	const setStep = (s: Step) => {
		const idx = STEPS.indexOf(s);
		setMaxStepIdx((prev) => Math.max(prev, idx));
		setStepRaw(s);
	};
	const [showHoopiDialog, setShowHoopiDialog] = useState(false);

	// Athlete data
	const [athleteName, setAthleteName] = useState("");
	const [birthDate, setBirthDate] = useState("");
	const [schoolYear, setSchoolYear] = useState("");
	const [athleteGender, setAthleteGender] = useState("");
	const [athleteNif, setAthleteNif] = useState("");
	const [athleteCc, setAthleteCc] = useState("");
	const [athleteNiss, setAthleteNiss] = useState("");
	const [athleteUtente, setAthleteUtente] = useState("");
	const [athleteAddress, setAthleteAddress] = useState("");
	const [athleteZipCode, setAthleteZipCode] = useState("");
	const [athleteCity, setAthleteCity] = useState("");
	const [athleteHeight, setAthleteHeight] = useState("");
	const [athleteWeight, setAthleteWeight] = useState("");
	const [isColegioStudent, setIsColegioStudent] = useState<boolean | null>(null);
	const [athletePhone, setAthletePhone] = useState("");

	// Selected activities
	const [selectedIds, setSelectedIds] = useState<string[]>([]);

	const athleteShortName = (() => {
		const parts = athleteName.trim().split(/\s+/);
		return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1]}` : athleteName;
	})();

	// Extra questions
	const [hasSibling, setHasSibling] = useState<boolean | null>(null);
	const [siblingName, setSiblingName] = useState("");
	const [isCoachChild, setIsCoachChild] = useState<boolean | null>(null);

	// Parent data
	const [parentName, setParentName] = useState("");
	const [parentEmail, setParentEmail] = useState("");
	const [parentPhone, setParentPhone] = useState("");
	const [parentNif, setParentNif] = useState("");
	const [parentCc, setParentCc] = useState("");
	const [parentRelation, setParentRelation] = useState("");
	const [parentWhatsApp, setParentWhatsApp] = useState<boolean | null>(null);

	// Consents
	const [consentCancel, setConsentCancel] = useState(false);
	const [consentData, setConsentData] = useState(false);
	const [consentImage, setConsentImage] = useState(false);
	const [observations, setObservations] = useState("");

	const { activities, loading } = useActivities();

	const birthYear = birthDate ? new Date(birthDate).getFullYear() : null;

	// Check if eligible for Hoopi
	const isHoopiEligible = HOOPI_SCHOOL_KEYS.includes(schoolYear);

	function handleAthleteNext() {
		if (isHoopiEligible && !showHoopiDialog) {
			setShowHoopiDialog(true);
		} else {
			setShowHoopiDialog(false);
			setStep("activities");
		}
	}

	return (
		<div>
			<section className="bg-primary py-10 text-center">
				<div className="container">
					<h1 className="font-display text-5xl font-semibold text-white">Inscrições</h1>
					<p className="mt-1 text-sm text-white/85">Época 2026/2027</p>
				</div>
			</section>

			<div className="container max-w-2xl py-10">
				<StepIndicator current={step} maxStepIdx={maxStepIdx} onStepClick={setStep} />

				{step === "type" && <StepType onSelect={() => setStep("athlete")} />}

				{step === "athlete" && (
					<>
						{showHoopiDialog && (
							<HoopiDialog
								onClose={() => {
									setShowHoopiDialog(false);
									setStep("activities");
								}}
							/>
						)}
						{!showHoopiDialog && (
							<StepAthlete
								name={athleteName}
								setName={setAthleteName}
								birthDate={birthDate}
								setBirthDate={setBirthDate}
								schoolYear={schoolYear}
								setSchoolYear={setSchoolYear}
								gender={athleteGender}
								setGender={setAthleteGender}
								nif={athleteNif}
								setNif={setAthleteNif}
								cc={athleteCc}
								setCc={setAthleteCc}
								niss={athleteNiss}
								setNiss={setAthleteNiss}
								utente={athleteUtente}
								setUtente={setAthleteUtente}
								address={athleteAddress}
								setAddress={setAthleteAddress}
								zipCode={athleteZipCode}
								setZipCode={setAthleteZipCode}
								city={athleteCity}
								setCity={setAthleteCity}
								height={athleteHeight}
								setHeight={setAthleteHeight}
								weight={athleteWeight}
								setWeight={setAthleteWeight}
								isColegioStudent={isColegioStudent}
								setIsColegioStudent={setIsColegioStudent}
								athletePhone={athletePhone}
								setAthletePhone={setAthletePhone}
								activities={activities}
								onBack={() => setStep("type")}
								onNext={handleAthleteNext}
							/>
						)}
					</>
				)}

				{step === "activities" && (
					<StepActivities
						activities={activities}
						loading={loading}
						birthYear={birthYear}
						schoolYear={schoolYear}
						selectedIds={selectedIds}
						setSelectedIds={setSelectedIds}
						athleteName={athleteShortName}
						athleteGender={athleteGender}
						onBack={() => setStep("athlete")}
						onNext={() => setStep("extra")}
					/>
				)}

				{step === "extra" && (
					<StepExtra
						hasSibling={hasSibling}
						setHasSibling={setHasSibling}
						siblingName={siblingName}
						setSiblingName={setSiblingName}
						isCoachChild={isCoachChild}
						setIsCoachChild={setIsCoachChild}
						athleteName={athleteShortName}
						athleteGender={athleteGender}
						onBack={() => setStep("activities")}
						onNext={() => setStep("parent")}
					/>
				)}

				{step === "parent" && (
					<StepParent
						name={parentName}
						setName={setParentName}
						email={parentEmail}
						setEmail={setParentEmail}
						phone={parentPhone}
						setPhone={setParentPhone}
						nif={parentNif}
						setNif={setParentNif}
						cc={parentCc}
						setCc={setParentCc}
						relation={parentRelation}
						setRelation={setParentRelation}
						whatsApp={parentWhatsApp}
						setWhatsApp={setParentWhatsApp}
						athleteName={athleteShortName}
						athleteGender={athleteGender}
						onBack={() => setStep("extra")}
						onNext={() => setStep("uploads")}
					/>
				)}

				{step === "uploads" && (
					<StepUploads
						athleteName={athleteShortName}
						athleteGender={athleteGender}
						onBack={() => setStep("parent")}
						onNext={() => setStep("summary")}
					/>
				)}

				{step === "summary" && (
					<StepSummary
						consentCancel={consentCancel}
						setConsentCancel={setConsentCancel}
						consentData={consentData}
						setConsentData={setConsentData}
						consentImage={consentImage}
						setConsentImage={setConsentImage}
						observations={observations}
						setObservations={setObservations}
						onBack={() => setStep("uploads")}
					/>
				)}
			</div>
		</div>
	);
}

// --- Step Components ---

function StepIndicator({ current, maxStepIdx, onStepClick }: { current: Step; maxStepIdx: number; onStepClick: (s: Step) => void }) {
	const steps: { key: Step; label: string }[] = [
		{ key: "type", label: "Tipo" },
		{ key: "athlete", label: "Atleta" },
		{ key: "activities", label: "Atividades" },
		{ key: "extra", label: "Informação Extra" },
		{ key: "parent", label: "Enc. Educação" },
		{ key: "uploads", label: "Documentos" },
		{ key: "summary", label: "Resumo" },
	];
	const currentIdx = steps.findIndex((s) => s.key === current);
	const containerRef = useRef<HTMLDivElement>(null);
	const stepRefs = useRef<(HTMLDivElement | null)[]>([]);

	useEffect(() => {
		const el = stepRefs.current[currentIdx];
		if (el && containerRef.current) {
			el.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
		}
	}, [currentIdx]);

	return (
		<div ref={containerRef} className="mb-8 flex items-center justify-between gap-1 overflow-x-auto">
			{steps.map((s, i) => {
				const reachable = i <= maxStepIdx;
				return (
					<div
						key={s.key}
						ref={(el) => { stepRefs.current[i] = el; }}
						className={`flex shrink-0 items-center ${reachable ? "cursor-pointer" : "cursor-not-allowed opacity-50"}`}
						onClick={() => reachable && onStepClick(s.key)}
					>
						<div
							className={`flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold ${i <= currentIdx ? "bg-primary text-white" : "bg-border text-text-light"}`}
						>
							{i + 1}
						</div>
						<span
							className={`ml-1 hidden text-[10px] font-medium sm:inline ${i <= currentIdx ? "text-primary" : "text-text-light"}`}
						>
							{s.label}
						</span>
						{i < steps.length - 1 && (
							<div className={`mx-1 h-0.5 w-3 sm:mx-2 sm:w-4 ${i < currentIdx ? "bg-primary" : "bg-border"}`} />
						)}
					</div>
				);
			})}
		</div>
	);
}

function StepType({ onSelect }: { onSelect: () => void }) {
	return (
		<div className="space-y-4">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">Tipo de inscrição</h2>
			<p className="text-sm text-text-light">
				Selecione o tipo de inscrição que pretende realizar.
			</p>
			<div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
				<button
					type="button"
					onClick={onSelect}
					className="rounded-xl border-2 border-primary bg-white p-6 text-left transition hover:bg-primary/5"
				>
					<div className="text-2xl">📝</div>
					<h3 className="mt-2 font-heading text-lg font-semibold text-primary">Nova Inscrição</h3>
					<p className="mt-1 text-xs text-text-light">Primeira inscrição na ADCCA</p>
				</button>
				<div className="cursor-not-allowed rounded-xl border-2 border-border bg-bg-light p-6 text-left opacity-50">
					<div className="text-2xl">🔄</div>
					<h3 className="mt-2 font-heading text-lg font-semibold text-gray-400">Renovação</h3>
					<p className="mt-1 text-xs text-text-light">Em breve disponível</p>
				</div>
			</div>
		</div>
	);
}

function HoopiDialog({ onClose }: { onClose: () => void }) {
	return (
		<div className="rounded-xl border-2 border-secondary bg-orange-50 p-6">
			<h3 className="mb-3 font-heading text-lg font-semibold text-secondary">Projeto Hoopi</h3>
			<p className="whitespace-pre-line text-sm leading-relaxed text-text">{HOOPI_INFO}</p>
			<button
				type="button"
				onClick={onClose}
				className="mt-5 rounded-lg bg-secondary px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-secondary/90"
			>
				Entendi, continuar →
			</button>
		</div>
	);
}

function StepAthlete({
	name,
	setName,
	birthDate,
	setBirthDate,
	schoolYear,
	setSchoolYear,
	gender,
	setGender,
	nif,
	setNif,
	cc,
	setCc,
	niss,
	setNiss,
	utente,
	setUtente,
	address,
	setAddress,
	zipCode,
	setZipCode,
	city,
	setCity,
	height,
	setHeight,
	weight,
	setWeight,
	isColegioStudent,
	setIsColegioStudent,
	athletePhone,
	setAthletePhone,
	activities,
	onBack,
	onNext,
}: {
	name: string;
	setName: (v: string) => void;
	birthDate: string;
	setBirthDate: (v: string) => void;
	schoolYear: string;
	setSchoolYear: (v: string) => void;
	gender: string;
	setGender: (v: string) => void;
	nif: string;
	setNif: (v: string) => void;
	cc: string;
	setCc: (v: string) => void;
	niss: string;
	setNiss: (v: string) => void;
	utente: string;
	setUtente: (v: string) => void;
	address: string;
	setAddress: (v: string) => void;
	zipCode: string;
	setZipCode: (v: string) => void;
	city: string;
	setCity: (v: string) => void;
	height: string;
	setHeight: (v: string) => void;
	weight: string;
	setWeight: (v: string) => void;
	isColegioStudent: boolean | null;
	setIsColegioStudent: (v: boolean) => void;
	athletePhone: string;
	setAthletePhone: (v: string) => void;
	activities: ActivityResponse[];
	onBack: () => void;
	onNext: () => void;
}) {
	const birthYear = birthDate ? new Date(birthDate).getFullYear() : null;
	const hasMatchingActivities = birthYear
		? activities.some((a) => a.birthYears.includes(birthYear))
		: true;
	const nifValid = !nif || validateNif(nif);
	const canProceed =
		name.trim() &&
		birthDate &&
		schoolYear &&
		gender &&
		hasMatchingActivities &&
		isColegioStudent !== null;

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">Dados do/a atleta</h2>
			<p className="text-sm text-text-light">Informação sobre a criança/jovem a inscrever.</p>

			<div className="space-y-4">
				<Field label="Nome completo do/a atleta" required>
					<input
						type="text"
						value={name}
						onChange={(e) => setName(e.target.value)}
						placeholder="Nome completo"
						className="form-input"
					/>
				</Field>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<Field label="Data de nascimento" required>
						<input
							type="date"
							value={birthDate}
							onChange={(e) => setBirthDate(e.target.value)}
							className="form-input"
						/>
						{birthDate && !hasMatchingActivities && (
							<span className="mt-1 block text-xs text-red-500">
								Não existem atividades disponíveis para esta data de nascimento.
							</span>
						)}
					</Field>
					<Field label="Género" required>
						<select
							value={gender}
							onChange={(e) => setGender(e.target.value)}
							className="form-input"
						>
							<option value="">Selecionar...</option>
							<option value="M">Masculino</option>
							<option value="F">Feminino</option>
						</select>
					</Field>
				</div>

				<Field label="Ano escolar (próximo ano letivo)" required>
					<select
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
				</Field>

				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<Field label="NIF do/a atleta">
						<input
							type="text"
							value={nif}
							onChange={(e) => setNif(e.target.value)}
							placeholder="123456789"
							maxLength={9}
							className={`form-input ${nif && !nifValid ? "border-red-400" : ""}`}
						/>
						{nif && !nifValid && (
							<span className="mt-1 block text-xs text-red-500">NIF inválido</span>
						)}
					</Field>
					<Field label="N.º Cartão de Cidadão">
						<input
							type="text"
							value={cc}
							onChange={(e) => setCc(e.target.value)}
							placeholder="12345678 9 XX0"
							maxLength={12}
							className="form-input"
						/>
					</Field>
				</div>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<Field label="NISS (Seg. Social)">
						<input
							type="text"
							value={niss}
							onChange={(e) => setNiss(e.target.value)}
							placeholder="12345678901"
							maxLength={11}
							className="form-input"
						/>
					</Field>
					<Field label="N.º Utente (SNS)">
						<input
							type="text"
							value={utente}
							onChange={(e) => setUtente(e.target.value)}
							placeholder="123456789"
							maxLength={9}
							className="form-input"
						/>
					</Field>
				</div>
				<Field label="Morada">
					<input
						type="text"
						value={address}
						onChange={(e) => setAddress(e.target.value)}
						placeholder="Rua, n.º, andar"
						className="form-input"
					/>
				</Field>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<Field label="Código postal">
						<input
							type="text"
							value={zipCode}
							onChange={(e) => setZipCode(e.target.value)}
							placeholder="4780-035"
							className="form-input"
						/>
					</Field>
					<Field label="Localidade">
						<input
							type="text"
							value={city}
							onChange={(e) => setCity(e.target.value)}
							placeholder="Vila Nova de Famalicão"
							className="form-input"
						/>
					</Field>
				</div>

				<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
					<Field label="Contacto do/a atleta (opcional)">
						<input
							type="tel"
							value={athletePhone}
							onChange={(e) => setAthletePhone(e.target.value)}
							placeholder="912 345 678"
							maxLength={9}
							className={`form-input ${athletePhone && !/^9\d{8}$/.test(athletePhone) ? "border-red-400" : ""}`}
						/>
						{athletePhone && !/^9\d{8}$/.test(athletePhone) && (
							<span className="mt-1 block text-xs text-red-500">Contacto inválido</span>
						)}
					</Field>
					<Field label="Altura (cm)">
						<input
							type="number"
							value={height}
							onChange={(e) => setHeight(e.target.value)}
							placeholder="130"
							className="form-input"
						/>
					</Field>
					<Field label="Peso (kg)">
						<input
							type="number"
							value={weight}
							onChange={(e) => setWeight(e.target.value)}
							placeholder="35"
							className="form-input"
						/>
					</Field>
				</div>

				<div>
					<p className="mb-2 text-sm font-medium text-gray-800">
						É aluno/a de alguma das escolas do Colégio das Caldinhas?{" "}
						<span className="text-primary">*</span>
					</p>
					<div className="flex gap-3">
						<ToggleBtn
							selected={isColegioStudent === true}
							onClick={() => setIsColegioStudent(true)}
						>
							Sim
						</ToggleBtn>
						<ToggleBtn
							selected={isColegioStudent === false}
							onClick={() => setIsColegioStudent(false)}
						>
							Não
						</ToggleBtn>
					</div>
				</div>
			</div>
			<NavButtons onBack={onBack} onNext={onNext} canProceed={!!canProceed} />
		</div>
	);
}

function StepActivities({
	activities,
	loading,
	birthYear,
	schoolYear,
	selectedIds,
	setSelectedIds,
	athleteName,
	athleteGender,
	onBack,
	onNext,
}: {
	activities: ActivityResponse[];
	loading: boolean;
	birthYear: number | null;
	schoolYear: string;
	selectedIds: string[];
	setSelectedIds: (v: string[]) => void;
	athleteName: string;
	athleteGender: string;
	onBack: () => void;
	onNext: () => void;
}) {
	const available = useMemo(() => {
		return activities.filter((a) => {
			const matchBirth = birthYear ? a.birthYears.includes(birthYear) : false;
			const matchSchool = a.schoolYears.some((sy) => sy.key === schoolYear);
			return matchBirth || matchSchool;
		});
	}, [activities, birthYear, schoolYear]);

	const conflicts = useMemo(() => {
		const selected = available.filter((a) => selectedIds.includes(a.id));
		const warnings: string[] = [];
		for (let i = 0; i < selected.length; i++) {
			for (let j = i + 1; j < selected.length; j++) {
				const a = selected[i];
				const b = selected[j];
				if (!a || !b) continue;
				for (const slotA of a.schedule) {
					for (const slotB of b.schedule) {
						if (
							slotA.weekdayKey === slotB.weekdayKey &&
							timesOverlap(slotA.startTime, slotA.endTime, slotB.startTime, slotB.endTime)
						) {
							warnings.push(
								`"${a.sport} - ${a.level}" e "${b.sport} - ${b.level}" têm horários sobrepostos (${slotA.weekday}).`,
							);
						}
					}
				}
			}
		}
		return warnings;
	}, [available, selectedIds]);

	function toggleActivity(id: string) {
		setSelectedIds(
			selectedIds.includes(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id],
		);
	}

	if (loading) return <div className="py-10 text-center text-text-light">A carregar...</div>;

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">Atividades disponíveis</h2>
			<p className="text-sm text-text-light">
				Selecione as atividades em que pretende inscrever {athleteGender === "M" ? "o" : "a"} {athleteName}. ({available.length}{" "}
				disponíveis) *
			</p>
			<p className="mb-3 text-xs italic font-semibold text-text-light">
				* Desconto de 20% aplicável a atletas inscritos em mais que uma modalidade.
			</p>

			{conflicts.length > 0 && (
				<div className="rounded-lg border border-amber-300 bg-amber-50 p-4">
					<div className="mb-1 flex items-center gap-2 text-sm font-semibold text-amber-800">
						⚠️ Conflito de horários
					</div>
					<ul className="space-y-1 text-xs text-amber-700">
						{conflicts.map((c) => (
							<li key={c}>{c}</li>
						))}
					</ul>
				</div>
			)}

			<div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
				{available.map((activity) => {
					const isSelected = selectedIds.includes(activity.id);
					const scheduleText = activity.schedule
						.map((s) => `${s.weekday} ${s.startTime}-${s.endTime}`)
						.join(" | ");
					return (
						<button
							key={activity.id}
							type="button"
							onClick={() => toggleActivity(activity.id)}
							className={`w-full rounded-lg border-2 p-4 text-left transition ${isSelected ? "border-primary bg-primary/5" : "border-border bg-white hover:border-primary/50"}`}
						>
							<div className="flex items-center justify-between">
								<div>
									<div className="font-heading text-base font-semibold text-gray-800">
										{activity.programKey === "HOOPI"
											? `Projeto Hoopi - ${activity.sport}`
											: activity.sport}
									</div>
									<div className="mt-0.5 text-xs font-medium text-secondary">{activity.level}</div>
									<div className="mt-1 text-xs text-text-light">{scheduleText}</div>
									<div className="mt-0.5 text-xs text-text-light">
										{activity.location} · {activity.price}
									</div>
								</div>
								<div
									className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${isSelected ? "border-primary bg-primary text-white" : "border-border"}`}
								>
									{isSelected && <span className="text-xs">✓</span>}
								</div>
							</div>
						</button>
					);
				})}
			</div>

			{available.length === 0 && (
				<div className="rounded-lg bg-bg-light p-6 text-center text-sm text-text-light">
					Nenhuma atividade disponível para os dados indicados.
				</div>
			)}
			<NavButtons onBack={onBack} onNext={onNext} canProceed={selectedIds.length > 0} />
		</div>
	);
}

function StepExtra({
	hasSibling,
	setHasSibling,
	siblingName,
	setSiblingName,
	isCoachChild,
	setIsCoachChild,
	athleteName,
	athleteGender,
	onBack,
	onNext,
}: {
	hasSibling: boolean | null;
	setHasSibling: (v: boolean) => void;
	siblingName: string;
	setSiblingName: (v: string) => void;
	isCoachChild: boolean | null;
	setIsCoachChild: (v: boolean) => void;
	athleteName: string;
	athleteGender: string;
	onBack: () => void;
	onNext: () => void;
}) {
	const article = athleteGender === "M" ? "O" : "A";
	const name = athleteName;
	const canProceed = hasSibling !== null && isCoachChild !== null;
	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">Informação Extra</h2>
			<div className="space-y-6">
				<div>
					<p className="mb-2 text-sm font-medium text-gray-800">
						{article} {name} tem algum/a irmão/ã inscrito/a ou a inscrever na ADCCA? *
					</p>
					<p className="mb-3 text-xs italic font-semibold text-text-light">
						* Desconto de 20% aplicável para irmãos.
					</p>
					<div className="flex gap-3">
						<ToggleBtn selected={hasSibling === true} onClick={() => setHasSibling(true)}>
							Sim
						</ToggleBtn>
						<ToggleBtn selected={hasSibling === false} onClick={() => setHasSibling(false)}>
							Não
						</ToggleBtn>
					</div>
					{hasSibling && (
						<input
							type="text"
							value={siblingName}
							onChange={(e) => setSiblingName(e.target.value)}
							placeholder="Nome do/a irmão/ã"
							className="form-input mt-3"
						/>
					)}
				</div>
				<div>
					<p className="mb-2 text-sm font-medium text-gray-800">
						{article} {name} é filho/a de um/a treinador/a da ADCCA?
					</p>
					<div className="flex gap-3">
						<ToggleBtn selected={isCoachChild === true} onClick={() => setIsCoachChild(true)}>
							Sim
						</ToggleBtn>
						<ToggleBtn selected={isCoachChild === false} onClick={() => setIsCoachChild(false)}>
							Não
						</ToggleBtn>
					</div>
				</div>
			</div>
			<NavButtons onBack={onBack} onNext={onNext} canProceed={canProceed} />
		</div>
	);
}

function StepParent({
	name,
	setName,
	email,
	setEmail,
	phone,
	setPhone,
	nif,
	setNif,
	cc,
	setCc,
	relation,
	setRelation,
	whatsApp,
	setWhatsApp,
	onBack,
	onNext,
}: {
	name: string;
	setName: (v: string) => void;
	email: string;
	setEmail: (v: string) => void;
	phone: string;
	setPhone: (v: string) => void;
	nif: string;
	setNif: (v: string) => void;
	cc: string;
	setCc: (v: string) => void;
	relation: string;
	setRelation: (v: string) => void;
	whatsApp: boolean | null;
	setWhatsApp: (v: boolean) => void;
	athleteName: string;
	athleteGender: string;
	onBack: () => void;
	onNext: () => void;
}) {
	const nifValid = !nif || validateNif(nif);
	const emailValid = !email || /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/.test(email);
	const phoneValid = !phone || /^9\d{8}$/.test(phone);
	const canProceed = name.trim() && email.trim() && emailValid && phone.trim() && phoneValid && relation && whatsApp !== null;
	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">
				Dados do/a Encarregado/a de Educação
			</h2>
			<div className="space-y-4">
				<Field label="Nome completo" required>
					<input
						type="text"
						value={name}
						onChange={(e) => setName(e.target.value)}
						placeholder="Nome completo"
						className="form-input"
					/>
				</Field>
				<Field label={`Grau de parentesco`} required>
					<select
						value={relation}
						onChange={(e) => setRelation(e.target.value)}
						className="form-input"
					>
						<option value="">Selecionar...</option>
						<option value="pai">Pai</option>
						<option value="mae">Mãe</option>
						<option value="tutor">Tutor/a legal</option>
						<option value="outro">Outro</option>
					</select>
				</Field>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<Field label="Email" required>
						<input
							type="email"
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							placeholder="email@exemplo.pt"
							className={`form-input ${email && !emailValid ? "border-red-400" : ""}`}
						/>
						{email && !emailValid && (
							<span className="mt-1 block text-xs text-red-500">Email inválido</span>
						)}
					</Field>
					<Field label="Contacto" required>
						<input
							type="tel"
							value={phone}
							onChange={(e) => setPhone(e.target.value)}
							placeholder="912 345 678"
							maxLength={9}
							className={`form-input ${phone && !phoneValid ? "border-red-400" : ""}`}
						/>
						{phone && !phoneValid && (
							<span className="mt-1 block text-xs text-red-500">Contacto inválido</span>
						)}
					</Field>
				</div>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<Field label="NIF">
						<input
							type="text"
							value={nif}
							onChange={(e) => setNif(e.target.value)}
							placeholder="123456789"
							maxLength={9}
							className={`form-input ${nif && !nifValid ? "border-red-400" : ""}`}
						/>
						{nif && !nifValid && (
							<span className="mt-1 block text-xs text-red-500">NIF inválido</span>
						)}
					</Field>
					<Field label="N.º Cartão de Cidadão">
						<input
							type="text"
							value={cc}
							onChange={(e) => setCc(e.target.value)}
							placeholder="12345678 9 XX0"
							maxLength={12}
							className="form-input"
						/>
					</Field>
				</div>
				<div>
					<p className="mb-2 text-sm font-medium text-gray-800">
						Autorizo a cedência deste contacto para a criação de grupos de WhatsApp, relativos às
						atividades em que o meu educando se encontra? <span className="text-primary">*</span>
					</p>
					<div className="flex gap-3">
						<ToggleBtn selected={whatsApp === true} onClick={() => setWhatsApp(true)}>
							Sim
						</ToggleBtn>
						<ToggleBtn selected={whatsApp === false} onClick={() => setWhatsApp(false)}>
							Não
						</ToggleBtn>
					</div>
				</div>
			</div>
			<NavButtons onBack={onBack} onNext={onNext} canProceed={!!canProceed} />
		</div>
	);
}

function StepUploads({
	athleteName,
	athleteGender,
	onBack,
	onNext,
}: { athleteName: string; athleteGender: string; onBack: () => void; onNext: () => void }) {
	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">Documentos</h2>
			<p className="text-sm text-text-light">
				Carregue os documentos necessários para a inscrição.
			</p>
			<div className="space-y-4">
				<div className="rounded-lg border-2 border-dashed border-border bg-bg-light p-8 text-center">
					<div className="text-3xl">📄</div>
					<p className="mt-2 text-sm font-medium text-gray-800">Cartão de Cidadão {athleteGender === "M" ? "do" : "da"} {athleteName}</p>
					<p className="mt-1 text-xs text-text-light">
						Funcionalidade de upload em breve disponível
					</p>
				</div>
				<div className="rounded-lg border-2 border-dashed border-border bg-bg-light p-8 text-center">
					<div className="text-3xl">📄</div>
					<p className="mt-2 text-sm font-medium text-gray-800">
						Cartão de Cidadão {athleteGender === "M" ? "do" : "da"} Encarregado/a de Educação
					</p>
					<p className="mt-1 text-xs text-text-light">
						Funcionalidade de upload em breve disponível
					</p>
				</div>
			</div>
			<NavButtons onBack={onBack} onNext={onNext} canProceed={true} />
		</div>
	);
}

function StepSummary({
	consentCancel,
	setConsentCancel,
	consentData,
	setConsentData,
	consentImage,
	setConsentImage,
	observations,
	setObservations,
	onBack,
}: {
	consentCancel: boolean;
	setConsentCancel: (v: boolean) => void;
	consentData: boolean;
	setConsentData: (v: boolean) => void;
	consentImage: boolean;
	setConsentImage: (v: boolean) => void;
	observations: string;
	setObservations: (v: string) => void;
	onBack: () => void;
}) {
	const allConsented = consentCancel && consentData;
	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">Resumo e declarações</h2>
			<p className="text-sm text-text-light">
				Leia e aceite as seguintes declarações para concluir a inscrição.
			</p>

			<div className="space-y-4 rounded-xl border border-border bg-bg-light p-5">
				<label className="flex items-start gap-3 cursor-pointer">
					<input
						type="checkbox"
						checked={consentCancel}
						onChange={(e) => setConsentCancel(e.target.checked)}
						className="mt-0.5 h-4 w-4 accent-primary"
					/>
					<span className="text-xs leading-relaxed text-text">
						Tomei conhecimento que, em caso de desistência, esta só é válida após o envio de
						informação de cancelamento de inscrição da atividades à direção da ADCCA, via email ou
						mensagem. <span className="text-primary">*</span>
					</span>
				</label>
				<label className="flex items-start gap-3 cursor-pointer">
					<input
						type="checkbox"
						checked={consentData}
						onChange={(e) => setConsentData(e.target.checked)}
						className="mt-0.5 h-4 w-4 accent-primary"
					/>
					<span className="text-xs leading-relaxed text-text">
						Tomei conhecimento e autorizo a ADCCA a utilizar os meus dados pessoais relativos à
						identificação, endereço e contactos para fins diretamente relacionados com a gestão da
						formação pela ADCCA, bem como a divulgação de ações de formação e/ou outros eventos
						relacionados com a sua atividade. <span className="text-primary">*</span>
					</span>
				</label>
				<label className="flex items-start gap-3 cursor-pointer">
					<input
						type="checkbox"
						checked={consentImage}
						onChange={(e) => setConsentImage(e.target.checked)}
						className="mt-0.5 h-4 w-4 accent-primary"
					/>
					<span className="text-xs leading-relaxed text-text">
						Autorizo a captação e divulgação de imagens do meu educando, para efeitos publicitários,
						no âmbito das atividades da ADCCA.
					</span>
				</label>
			</div>

			<Field label="Observações (opcional)">
				<textarea
					value={observations}
					onChange={(e) => setObservations(e.target.value)}
					rows={3}
					placeholder="Alguma informação adicional que considere relevante..."
					className="form-input resize-none"
				/>
			</Field>

			<div className="flex items-center justify-between pt-4">
				<button
					type="button"
					onClick={onBack}
					className="text-sm font-medium text-text-light hover:text-text"
				>
					← Voltar
				</button>
				<button
					type="button"
					disabled={!allConsented}
					onClick={() => alert("Inscrição submetida! (integração com backend em breve)")}
					className="rounded-lg bg-primary px-8 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-primary-dark hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
				>
					Submeter inscrição
				</button>
			</div>
		</div>
	);
}

// --- Utility Components ---

function Field({
	label,
	required,
	children,
}: {
	label: string;
	required?: boolean;
	children: React.ReactNode;
}) {
	return (
		<div>
			<span className="mb-1 block text-sm font-medium text-gray-800">
				{label} {required && <span className="text-primary">*</span>}
			</span>
			{children}
		</div>
	);
}

function NavButtons({
	onBack,
	onNext,
	canProceed,
}: {
	onBack: () => void;
	onNext: () => void;
	canProceed: boolean;
}) {
	return (
		<div className="flex items-center justify-between pt-6">
			<button
				type="button"
				onClick={onBack}
				className="text-sm font-medium text-text-light hover:text-text"
			>
				← Voltar
			</button>
			<button
				type="button"
				onClick={onNext}
				disabled={!canProceed}
				className="rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
			>
				Continuar →
			</button>
		</div>
	);
}

function ToggleBtn({
	selected,
	onClick,
	children,
}: {
	selected: boolean;
	onClick: () => void;
	children: React.ReactNode;
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			className={`rounded-lg border-2 px-5 py-2 text-sm font-medium transition ${selected ? "border-primary bg-primary/5 text-primary" : "border-border text-text-light hover:border-primary/50"}`}
		>
			{children}
		</button>
	);
}

// --- Helpers ---

function timesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
	const toMin = (t: string) => {
		const parts = t.split(":").map(Number);
		return (parts[0] ?? 0) * 60 + (parts[1] ?? 0);
	};
	return toMin(startA) < toMin(endB) && toMin(startB) < toMin(endA);
}
