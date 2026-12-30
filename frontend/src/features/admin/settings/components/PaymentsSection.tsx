import type { AssociationSettings } from "@/api/settings";
import { NumberInput } from "@/components/form/NumberInput";
import { ToggleSwitch } from "@/components/ui";
import { t } from "@/i18n";
import { PaymentTermsFields } from "./PaymentTermsFields";
import { SettingsCard, type SettingsSectionProps } from "./SettingsCard";

/** The day invoices go out and the payment terms, as a card of their own. */
export function PaymentsSection({ form, onChange, ...save }: SettingsSectionProps) {
	function setField<K extends keyof AssociationSettings>(key: K, value: AssociationSettings[K]) {
		onChange({ ...form, [key]: value });
	}

	return (
		<SettingsCard title={t("admin.settings.payments.title")} {...save}>
			{/* Two columns once the card is wide enough for them, one on a narrow card. */}
			<div className="@container">
				<div className="grid grid-cols-1 items-start gap-4 @md:grid-cols-2">
					<div>
						<label className="mb-1 block text-sm font-medium text-on-surface" htmlFor="payment-day">
							{t("admin.settings.payments.paymentDayLabel")}
						</label>
						<NumberInput
							id="payment-day"
							min={1}
							max={28}
							value={form.paymentDayOfMonth}
							onChange={(v) => setField("paymentDayOfMonth", v)}
							className="form-input w-24"
						/>
					</div>

					<PaymentTermsFields values={form} onChange={setField} />
				</div>
				<div className="mt-5 flex items-start justify-between gap-4 border-t border-border pt-4">
					<div>
						<p className="text-sm font-medium text-on-surface">
							{t("admin.settings.payments.ownPageLabel")}
						</p>
						<p className="mt-1 text-xs text-text-light">
							{t("admin.settings.payments.ownPageHint")}
						</p>
					</div>
					<ToggleSwitch
						checked={form.invoicesOnPaymentPage}
						onChange={(value) => setField("invoicesOnPaymentPage", value)}
						aria-label={t("admin.settings.payments.ownPageLabel")}
					/>
				</div>
			</div>
		</SettingsCard>
	);
}
