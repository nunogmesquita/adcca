import type { AssociationSettings } from "@/api/settings";
import { NumberInput } from "@/components/form/NumberInput";
import { t } from "@/i18n";

type PaymentTermsKey = "paymentDueDays" | "paymentGraceDays" | "paymentReminderIntervalDays";

const FIELDS: { key: PaymentTermsKey; id: string; min: number; label: string; hint: string }[] = [
	{
		key: "paymentDueDays",
		id: "payment-due-days",
		min: 0,
		label: t("admin.settings.paymentTerms.dueDaysLabel"),
		hint: t("admin.settings.paymentTerms.dueDaysHint"),
	},
	{
		key: "paymentGraceDays",
		id: "payment-grace-days",
		min: 0,
		label: t("admin.settings.paymentTerms.graceDaysLabel"),
		hint: t("admin.settings.paymentTerms.graceDaysHint"),
	},
	{
		key: "paymentReminderIntervalDays",
		id: "payment-reminder-interval-days",
		min: 1,
		label: t("admin.settings.paymentTerms.reminderIntervalLabel"),
		hint: t("admin.settings.paymentTerms.reminderIntervalHint"),
	},
];

interface PaymentTermsFieldsProps {
	values: Pick<AssociationSettings, PaymentTermsKey>;
	onChange: (key: PaymentTermsKey, value: number) => void;
}

/** The three payment-term settings: days to due date, days references stay valid after it, reminder spacing. */
export function PaymentTermsFields({ values, onChange }: Readonly<PaymentTermsFieldsProps>) {
	return (
		<>
			{FIELDS.map((field) => (
				<div key={field.key}>
					<label className="mb-1 block text-sm font-medium text-on-surface" htmlFor={field.id}>
						{field.label}
					</label>
					<NumberInput
						id={field.id}
						min={field.min}
						max={90}
						value={values[field.key]}
						onChange={(v) => onChange(field.key, v)}
						className="form-input w-24"
						aria-describedby={`${field.id}-hint`}
					/>
					<p id={`${field.id}-hint`} className="mt-1 text-xs text-text-light">
						{field.hint}
					</p>
				</div>
			))}
		</>
	);
}
