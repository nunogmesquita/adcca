import { Field, FormStep, NavButtons } from "@/components/form";
import { t } from "@/i18n";
import { normalizePhone, validateEmail, validatePhone } from "@/utils/validation";
import type { CampParent } from "../campAnswers";

interface StepParentInfoProps {
	value: CampParent;
	onChange: (change: Partial<CampParent>) => void;
	onBack: () => void;
	onNext: () => void;
}

/** The guardian of a child new to the club, on a camp sign-up. */
export function StepParentInfo({ value, onChange, onBack, onNext }: Readonly<StepParentInfoProps>) {
	const canProceed =
		value.name.trim().length > 0 && validateEmail(value.email) && validatePhone(value.phone);

	return (
		<FormStep title={t("shared.parentForm.title")}>
			<div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
				<Field
					label={t("shared.parentForm.nameLabel")}
					value={value.name}
					onChange={(name) => onChange({ name })}
					required
					colSpan={2}
					autoComplete="name"
				/>
				<Field
					label={t("shared.parentForm.emailLabel")}
					value={value.email}
					type="email"
					onChange={(email) => onChange({ email })}
					required
					validate={validateEmail}
					errorMessage={t("shared.parentForm.emailError")}
					hint={t("enrollment.hints.email")}
					autoComplete="email"
				/>
				<Field
					label={t("shared.parentForm.phoneLabel")}
					value={value.phone}
					onChange={(phone) => onChange({ phone })}
					inputFilter={normalizePhone}
					required
					maxLength={17}
					validate={validatePhone}
					errorMessage={t("shared.parentForm.phoneError")}
					hint={t("enrollment.hints.mobile")}
					autoComplete="tel-national"
				/>
			</div>
			<NavButtons onBack={onBack} onNext={onNext} canProceed={canProceed} />
		</FormStep>
	);
}
