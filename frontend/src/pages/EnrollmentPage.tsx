import { useMemo, useState } from "react";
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
];

type Step = "type" | "athlete" | "activities" | "extra" | "parent" | "summary";

export function EnrollmentPage() {
	const [step, setStep] = useState<Step>("type");

	// Athlete data
	const [athleteName, setAthleteName] = useState("");
	const [birthYear, setBirthYear] = useState("");
	const [schoolYear, setSchoolYear] = useState("");

	// Selected activities
	const [selectedIds, setSelectedIds] = useState<string[]>([]);

	// Extra questions
	const [hasSibling, setHasSibling] = useState<boolean | null>(null);
	const [siblingName, setSiblingName] = useState("");
	const [isCoachChild, setIsCoachChild] = useState<boolean | null>(null);

	// Parent data
	const [parentName, setParentName] = useState("");
	const [parentEmail, setParentEmail] = useState("");
	const [parentPhone, setParentPhone] = useState("");
	const [parentNif, setParentNif] = useState("");

	const { activities, loading } = useActivities();

	return (
		<div>
			<section className="bg-primary py-10 text-center">
				<div className="container">
					<h1 className="font-display text-5xl font-semibold text-white">Inscrições</h1>
					<p className="mt-1 text-sm text-white/85">Época 2026/2027</p>
				</div>
			</section>

			<div className="container max-w-2xl py-10">
				{/* Progress */}
				<StepIndicator current={step} />

				{step === "type" && <StepType onSelect={() => setStep("athlete")} />}

				{step === "athlete" && (
					<StepAthlete
						name={athleteName}
						setName={setAthleteName}
						birthYear={birthYear}
						setBirthYear={setBirthYear}
						schoolYear={schoolYear}
						setSchoolYear={setSchoolYear}
						onBack={() => setStep("type")}
						onNext={() => setStep("activities")}
					/>
				)}

				{step === "activities" && (
					<StepActivities
						activities={activities}
						loading={loading}
						birthYear={birthYear}
						schoolYear={schoolYear}
						selectedIds={selectedIds}
						setSelectedIds={setSelectedIds}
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
						onBack={() => setStep("extra")}
						onNext={() => setStep("summary")}
					/>
				)}

				{step === "summary" && (
					<StepSummary
						athleteName={athleteName}
						birthYear={birthYear}
						schoolYear={schoolYear}
						selectedIds={selectedIds}
						activities={activities}
						hasSibling={hasSibling}
						siblingName={siblingName}
						isCoachChild={isCoachChild}
						parentName={parentName}
						parentEmail={parentEmail}
						parentPhone={parentPhone}
						parentNif={parentNif}
						onBack={() => setStep("parent")}
					/>
				)}
			</div>
		</div>
	);
}

// --- Step Components ---

function StepIndicator({ current }: { current: Step }) {
	const steps: { key: Step; label: string }[] = [
		{ key: "type", label: "Tipo" },
		{ key: "athlete", label: "Atleta" },
		{ key: "activities", label: "Atividades" },
		{ key: "extra", label: "Info extra" },
		{ key: "parent", label: "Encarregado" },
		{ key: "summary", label: "Resumo" },
	];
	const currentIdx = steps.findIndex((s) => s.key === current);

	return (
		<div className="mb-8 flex items-center justify-between">
			{steps.map((s, i) => (
				<div key={s.key} className="flex items-center">
					<div
						className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${i <= currentIdx ? "bg-primary text-white" : "bg-border text-text-light"}`}
					>
						{i + 1}
					</div>
					<span
						className={`ml-2 hidden text-xs font-medium sm:inline ${i <= currentIdx ? "text-primary" : "text-text-light"}`}
					>
						{s.label}
					</span>
					{i < steps.length - 1 && (
						<div className={`mx-3 h-0.5 w-6 ${i < currentIdx ? "bg-primary" : "bg-border"}`} />
					)}
				</div>
			))}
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

function StepAthlete({
	name,
	setName,
	birthYear,
	setBirthYear,
	schoolYear,
	setSchoolYear,
	onBack,
	onNext,
}: {
	name: string;
	setName: (v: string) => void;
	birthYear: string;
	setBirthYear: (v: string) => void;
	schoolYear: string;
	setSchoolYear: (v: string) => void;
	onBack: () => void;
	onNext: () => void;
}) {
	const currentYear = new Date().getFullYear();
	const years = Array.from({ length: 20 }, (_, i) => currentYear - 3 - i);
	const canProceed = name.trim() && birthYear && schoolYear;

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">Dados do atleta</h2>
			<p className="text-sm text-text-light">Informação sobre a criança/jovem a inscrever.</p>

			<div className="space-y-4">
				<FormField label="Nome completo do atleta" required>
					<input
						type="text"
						value={name}
						onChange={(e) => setName(e.target.value)}
						placeholder="Nome completo"
						className="form-input"
					/>
				</FormField>
				<FormField label="Ano de nascimento" required>
					<select
						value={birthYear}
						onChange={(e) => setBirthYear(e.target.value)}
						className="form-input"
					>
						<option value="">Selecionar...</option>
						{years.map((y) => (
							<option key={y} value={y}>
								{y}
							</option>
						))}
					</select>
				</FormField>
				<FormField label="Ano escolar (próximo ano letivo)" required>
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
				</FormField>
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
	onBack,
	onNext,
}: {
	activities: ActivityResponse[];
	loading: boolean;
	birthYear: string;
	schoolYear: string;
	selectedIds: string[];
	setSelectedIds: (v: string[]) => void;
	onBack: () => void;
	onNext: () => void;
}) {
	const available = useMemo(() => {
		return activities.filter((a) => {
			const matchBirth = a.birthYears.includes(Number(birthYear));
			const matchSchool = a.schoolYears.some((sy) => sy.key === schoolYear);
			return matchBirth || matchSchool;
		});
	}, [activities, birthYear, schoolYear]);

	// Detect schedule conflicts among selected activities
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
				Selecione as atividades em que pretende inscrever o atleta. Mostrando {available.length}{" "}
				atividade(s) compatíveis.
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

			<div className="space-y-3">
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
									<div className="text-[10px] font-bold uppercase tracking-wider text-secondary">
										{activity.programKey === "HOOPI"
											? `Projeto Hoopi - ${activity.sport}`
											: activity.sport}
									</div>
									<div className="font-heading text-base font-semibold text-gray-800">
										{activity.level}
									</div>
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
					Nenhuma atividade disponível para o ano de nascimento e ano escolar indicados.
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
	onBack,
	onNext,
}: {
	hasSibling: boolean | null;
	setHasSibling: (v: boolean) => void;
	siblingName: string;
	setSiblingName: (v: string) => void;
	isCoachChild: boolean | null;
	setIsCoachChild: (v: boolean) => void;
	onBack: () => void;
	onNext: () => void;
}) {
	const canProceed = hasSibling !== null && isCoachChild !== null;

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">Informações adicionais</h2>

			<div className="space-y-6">
				<div>
					<p className="mb-2 text-sm font-medium text-gray-800">
						O atleta tem irmão(ã) inscrito(a) ou a inscrever na ADCCA?
					</p>
					<p className="mb-3 text-xs text-text-light">Desconto de 20% aplicável para irmãos.</p>
					<div className="flex gap-3">
						<ToggleButton selected={hasSibling === true} onClick={() => setHasSibling(true)}>
							Sim
						</ToggleButton>
						<ToggleButton selected={hasSibling === false} onClick={() => setHasSibling(false)}>
							Não
						</ToggleButton>
					</div>
					{hasSibling && (
						<input
							type="text"
							value={siblingName}
							onChange={(e) => setSiblingName(e.target.value)}
							placeholder="Nome do(a) irmão(ã)"
							className="form-input mt-3"
						/>
					)}
				</div>

				<div>
					<p className="mb-2 text-sm font-medium text-gray-800">
						O atleta é filho(a) de um treinador da ADCCA?
					</p>
					<div className="flex gap-3">
						<ToggleButton selected={isCoachChild === true} onClick={() => setIsCoachChild(true)}>
							Sim
						</ToggleButton>
						<ToggleButton selected={isCoachChild === false} onClick={() => setIsCoachChild(false)}>
							Não
						</ToggleButton>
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
	onBack: () => void;
	onNext: () => void;
}) {
	const canProceed = name.trim() && email.trim() && phone.trim();

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">
				Dados do encarregado de educação
			</h2>
			<p className="text-sm text-text-light">Informação do responsável pela inscrição.</p>

			<div className="space-y-4">
				<FormField label="Nome completo" required>
					<input
						type="text"
						value={name}
						onChange={(e) => setName(e.target.value)}
						placeholder="Nome completo"
						className="form-input"
					/>
				</FormField>
				<FormField label="Email" required>
					<input
						type="email"
						value={email}
						onChange={(e) => setEmail(e.target.value)}
						placeholder="email@exemplo.pt"
						className="form-input"
					/>
				</FormField>
				<FormField label="Telefone" required>
					<input
						type="tel"
						value={phone}
						onChange={(e) => setPhone(e.target.value)}
						placeholder="+351 912 345 678"
						className="form-input"
					/>
				</FormField>
				<FormField label="NIF (opcional)">
					<input
						type="text"
						value={nif}
						onChange={(e) => setNif(e.target.value)}
						placeholder="123456789"
						className="form-input"
					/>
				</FormField>
			</div>

			<NavButtons onBack={onBack} onNext={onNext} canProceed={!!canProceed} />
		</div>
	);
}

function StepSummary({
	athleteName,
	birthYear,
	schoolYear,
	selectedIds,
	activities,
	hasSibling,
	siblingName,
	isCoachChild,
	parentName,
	parentEmail,
	parentPhone,
	parentNif,
	onBack,
}: {
	athleteName: string;
	birthYear: string;
	schoolYear: string;
	selectedIds: string[];
	activities: ActivityResponse[];
	hasSibling: boolean | null;
	siblingName: string;
	isCoachChild: boolean | null;
	parentName: string;
	parentEmail: string;
	parentPhone: string;
	parentNif: string;
	onBack: () => void;
}) {
	const selectedActivities = activities.filter((a) => selectedIds.includes(a.id));
	const schoolYearLabel = SCHOOL_YEARS.find((sy) => sy.key === schoolYear)?.label ?? schoolYear;

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">Resumo da inscrição</h2>
			<p className="text-sm text-text-light">Verifique os dados antes de submeter.</p>

			<div className="space-y-4 rounded-xl border border-border bg-bg-light p-6">
				<SummarySection title="Atleta">
					<SummaryRow label="Nome" value={athleteName} />
					<SummaryRow label="Nascimento" value={birthYear} />
					<SummaryRow label="Ano escolar" value={schoolYearLabel} />
				</SummarySection>

				<SummarySection title="Atividades selecionadas">
					{selectedActivities.map((a) => (
						<div key={a.id} className="text-sm text-text">
							<strong>{a.sport}</strong> — {a.level} ({a.price})
						</div>
					))}
				</SummarySection>

				<SummarySection title="Informações adicionais">
					<SummaryRow
						label="Irmão na ADCCA"
						value={hasSibling ? `Sim — ${siblingName || "(não indicado)"}` : "Não"}
					/>
					<SummaryRow label="Filho(a) de treinador" value={isCoachChild ? "Sim" : "Não"} />
				</SummarySection>

				<SummarySection title="Encarregado de educação">
					<SummaryRow label="Nome" value={parentName} />
					<SummaryRow label="Email" value={parentEmail} />
					<SummaryRow label="Telefone" value={parentPhone} />
					{parentNif && <SummaryRow label="NIF" value={parentNif} />}
				</SummarySection>
			</div>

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
					onClick={() =>
						alert("Inscrição submetida com sucesso! (integração com backend em breve)")
					}
					className="rounded-lg bg-primary px-8 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-primary-dark hover:shadow-lg"
				>
					Submeter inscrição
				</button>
			</div>
		</div>
	);
}

// --- Utility Components ---

function FormField({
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

function ToggleButton({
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

function SummarySection({ title, children }: { title: string; children: React.ReactNode }) {
	return (
		<div className="border-b border-border pb-3 last:border-0 last:pb-0">
			<h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-text-light">{title}</h4>
			<div className="space-y-1">{children}</div>
		</div>
	);
}

function SummaryRow({ label, value }: { label: string; value: string }) {
	return (
		<div className="flex gap-2 text-sm">
			<span className="min-w-[120px] text-text-light">{label}:</span>
			<span className="font-medium text-gray-800">{value}</span>
		</div>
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
