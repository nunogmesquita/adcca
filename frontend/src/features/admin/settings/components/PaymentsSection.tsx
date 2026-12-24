import type React from "react";
import type { AssociationSettings } from "@/api/settings";
import { NumberInput } from "@/components/form/NumberInput";
import { Button, ToggleSwitch } from "@/components/ui";
import { Alert } from "@/components/ui/Alert";
import { t } from "@/i18n";
import { PaymentTermsFields } from "./PaymentTermsFields";

interface PaymentsSectionProps {
	form: AssociationSettings;
	onChange: (form: AssociationSettings) => void;
	onSave: (e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) => void;
	loading: boolean;
	message: { ok: boolean; text: string } | null;
}

/** The day invoices go out and the payment terms, as a card of their own. */
export function PaymentsSection({
	form,
	onChange,
	onSave,
	loading,
	message,
}: Readonly<PaymentsSectionProps>) {
	function setField<K extends keyof AssociationSettings>(key: K, value: AssociationSettings[K]) {
		onChange({ ...form, [key]: value });
	}

	return (
		<section className="flex h-full flex-col rounded-xl border border-border bg-surface p-6 shadow-sm">
			<h2 className="mb-4 text-sm font-semibold text-on-surface-variant">
				{t("admin.settings.payments.title")}
			</h2>
			<form onSubmit={onSave} className="flex flex-1 flex-col">
				{/* Two columns once the card is wide enough for them, one on a narrow card. */}
				<div className="@container">
					<div className="grid grid-cols-1 items-start gap-4 @md:grid-cols-2">
						<div>
							<label
								className="mb-1 block text-sm font-medium text-on-surface"
								htmlFor="payment-day"
							>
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

				<div className="mt-auto space-y-3 pt-4">
					{message && <Alert tone={message.ok ? "success" : "danger"}>{message.text}</Alert>}
					<Button type="submit" loading={loading} loadingText={t("common.saving")}>
						{t("common.save")}
					</Button>
				</div>
			</form>
		</section>
	);
}
