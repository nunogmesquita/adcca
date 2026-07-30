import { NavButtons } from "@/components/form";
import { t } from "@/i18n";
import { Field } from "../components/Field";
import { ToggleBtn } from "../components/ToggleBtn";
import { validateCc, validateNif } from "../enrollment.utils";

interface StepParentProps {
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
	ccValidity: string;
	setCcValidity: (v: string) => void;
	relation: string;
	setRelation: (v: string) => void;
	whatsApp: boolean | null;
	setWhatsApp: (v: boolean) => void;
	athleteName: string;
	athleteGender: string;
	onBack: () => void;
	onNext: () => void;
}

export function StepParent({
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
	ccValidity,
	setCcValidity,
	relation,
	setRelation,
	whatsApp,
	setWhatsApp,
	onBack,
	onNext,
}: Readonly<StepParentProps>) {
	const nifValid = !nif || validateNif(nif);
	const ccValid = !cc || validateCc(cc);
	const emailValid = !email || /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email);
	const phoneValid = !phone || /^9\d{8}$/.test(phone);
	const canProceed =
		name.trim() &&
		email.trim() &&
		emailValid &&
		phone.trim() &&
		phoneValid &&
		relation &&
		whatsApp !== null;

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">
				{t("enrollment.stepParent.title")}
			</h2>
			<div className="space-y-4">
				<Field label={t("enrollment.stepParent.fullName")} required>
					<input
						type="text"
						value={name}
						onChange={(e) => setName(e.target.value)}
						placeholder={t("enrollment.stepParent.fullName")}
						className="form-input"
					/>
				</Field>
				<Field label={t("enrollment.stepParent.relation")} required>
					<select
						value={relation}
						onChange={(e) => setRelation(e.target.value)}
						className="form-input"
					>
						<option value="">{t("enrollment.stepParent.relationPlaceholder")}</option>
						<option value="pai">{t("enrollment.stepParent.relationFather")}</option>
						<option value="mae">{t("enrollment.stepParent.relationMother")}</option>
						<option value="tutor">{t("enrollment.stepParent.relationTutor")}</option>
						<option value="outro">{t("enrollment.stepParent.relationOther")}</option>
					</select>
				</Field>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<Field label={t("enrollment.stepParent.email")} required>
						<input
							type="email"
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							placeholder={t("enrollment.stepParent.emailPlaceholder")}
							className={`form-input ${email && !emailValid ? "border-red-400" : ""}`}
						/>
						{email && !emailValid && (
							<span className="mt-1 block text-xs text-red-500">
								{t("enrollment.validation.invalidEmail")}
							</span>
						)}
					</Field>
					<Field label={t("enrollment.stepParent.phone")} required>
						<input
							type="tel"
							value={phone}
							onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
							placeholder={t("enrollment.stepParent.phonePlaceholder")}
							maxLength={9}
							className={`form-input ${phone && !phoneValid ? "border-red-400" : ""}`}
						/>
						{phone && !phoneValid && (
							<span className="mt-1 block text-xs text-red-500">
								{t("enrollment.validation.invalidPhone")}
							</span>
						)}
					</Field>
				</div>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<Field label={t("enrollment.stepParent.nif")}>
						<input
							type="text"
							value={nif}
							onChange={(e) => setNif(e.target.value.replace(/\D/g, ""))}
							placeholder="123456789"
							maxLength={9}
							className={`form-input ${nif && !nifValid ? "border-red-400" : ""}`}
						/>
						{nif && !nifValid && (
							<span className="mt-1 block text-xs text-red-500">
								{t("enrollment.validation.invalidNif")}
							</span>
						)}
					</Field>
					<Field label={t("enrollment.stepParent.cc")}>
						<input
							type="text"
							value={cc}
							onChange={(e) => setCc(e.target.value)}
							placeholder="12345678 9 XX0"
							maxLength={13}
							className={`form-input ${cc && !ccValid ? "border-red-400" : ""}`}
						/>
						{cc && !ccValid && (
							<span className="mt-1 block text-xs text-red-500">
								{t("enrollment.validation.invalidCc")}
							</span>
						)}
					</Field>
				</div>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<Field label={t("enrollment.stepParent.ccValidity")}>
						<input
							type="date"
							value={ccValidity}
							onChange={(e) => setCcValidity(e.target.value)}
							className="form-input"
						/>
					</Field>
				</div>
				<div>
					<p className="mb-2 text-sm font-medium text-gray-800">
						{t("enrollment.stepParent.whatsAppConsent")}{" "}
						<span className="text-primary">{t("common.required")}</span>
					</p>
					<div className="flex gap-3">
						<ToggleBtn selected={whatsApp === true} onClick={() => setWhatsApp(true)}>
							{t("common.yes")}
						</ToggleBtn>
						<ToggleBtn selected={whatsApp === false} onClick={() => setWhatsApp(false)}>
							{t("common.no")}
						</ToggleBtn>
					</div>
				</div>
			</div>
			<NavButtons onBack={onBack} onNext={onNext} canProceed={!!canProceed} />
		</div>
	);
}
