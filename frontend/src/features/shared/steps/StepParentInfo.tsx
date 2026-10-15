import { Field, FormStep, NavButtons } from "@/components/form";
import { t } from "@/i18n";

interface StepParentInfoProps {
	title: string;
	name: string;
	setName: (v: string) => void;
	email: string;
	setEmail: (v: string) => void;
	phone: string;
	setPhone: (v: string) => void;
	onBack: () => void;
	onNext: () => void;
}

export function StepParentInfo({
	title,
	name,
	setName,
	email,
	setEmail,
	phone,
	setPhone,
	onBack,
	onNext,
}: Readonly<StepParentInfoProps>) {
	const emailValid = email === "" || /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email);
	const phoneValid = phone === "" || /^9\d{8}$/.test(phone);
	const canProceed =
		name.trim().length > 0 && emailValid && email.length > 0 && phoneValid && phone.length > 0;

	return (
		<FormStep title={title}>
			<div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
				<Field
					label={t("shared.parentForm.nameLabel")}
					value={name}
					onChange={setName}
					required
					colSpan={2}
					autoComplete="name"
				/>
				<Field
					label={t("shared.parentForm.emailLabel")}
					value={email}
					type="email"
					onChange={setEmail}
					required
					validate={(v) => /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(v)}
					errorMessage={t("shared.parentForm.emailError")}
					hint={t("enrollment.hints.email")}
					autoComplete="email"
				/>
				<Field
					label={t("shared.parentForm.phoneLabel")}
					value={phone}
					onChange={setPhone}
					required
					digitsOnly
					maxLength={9}
					validate={(v) => /^9\d{8}$/.test(v)}
					errorMessage={t("shared.parentForm.phoneError")}
					hint={t("enrollment.hints.mobile")}
					autoComplete="tel-national"
				/>
			</div>
			<NavButtons onBack={onBack} onNext={onNext} canProceed={canProceed} />
		</FormStep>
	);
}
