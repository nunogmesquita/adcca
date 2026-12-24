import { type FormEvent, useState } from "react";
import { FormField } from "@/components/form";
import { Button } from "@/components/ui";
import { t } from "@/i18n";
import { normalizePhone, validateEmail, validatePhone } from "@/utils/validation";

export interface Buyer {
	readonly name: string;
	readonly email: string;
	readonly phone: string;
}

interface BuyerFormProps {
	readonly value: Buyer;
	readonly onChange: (buyer: Buyer) => void;
	/** Only called with every field filled in well. */
	readonly onSubmit: () => void;
	readonly submitting: boolean;
	/** Something in the cart can't be bought. */
	readonly blocked: boolean;
}

/** Who is buying: what the club needs to tell them the order is ready, and nothing else. */
export function BuyerForm({ value, onChange, onSubmit, submitting, blocked }: BuyerFormProps) {
	const [tried, setTried] = useState(false);
	const errors = {
		name: value.name.trim() ? null : t("shop.buyer.nameMissing"),
		email: validateEmail(value.email.trim()) ? null : t("shop.buyer.emailInvalid"),
		phone: validatePhone(value.phone) ? null : t("shop.buyer.phoneInvalid"),
	};
	const shown = (field: keyof Buyer) => (tried ? errors[field] : null);

	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setTried(true);
		const wrong = (["name", "email", "phone"] as const).find((field) => errors[field]);
		if (!wrong) return onSubmit();
		event.currentTarget.querySelector<HTMLInputElement>(`[name="${wrong}"]`)?.focus();
	}

	return (
		<form noValidate onSubmit={submit} className="flex flex-col gap-4">
			<FormField label={t("shop.buyer.name")} error={shown("name")}>
				{(control) => (
					<input
						{...control}
						name="name"
						autoComplete="name"
						maxLength={255}
						className="form-input"
						value={value.name}
						onChange={(e) => onChange({ ...value, name: e.target.value })}
					/>
				)}
			</FormField>
			<FormField
				label={t("shop.buyer.email")}
				hint={t("shop.buyer.emailHint")}
				error={shown("email")}
			>
				{(control) => (
					<input
						{...control}
						name="email"
						type="email"
						autoComplete="email"
						maxLength={255}
						className="form-input"
						value={value.email}
						onChange={(e) => onChange({ ...value, email: e.target.value })}
					/>
				)}
			</FormField>
			<FormField label={t("shop.buyer.phone")} error={shown("phone")}>
				{(control) => (
					<input
						{...control}
						name="phone"
						type="tel"
						inputMode="numeric"
						autoComplete="tel-national"
						className="form-input"
						value={value.phone}
						onChange={(e) => onChange({ ...value, phone: normalizePhone(e.target.value) })}
					/>
				)}
			</FormField>
			<p className="text-body-sm mt-1.5 text-on-surface-variant">{t("shop.buyer.pickup")}</p>
			<Button
				type="submit"
				size="lg"
				disabled={blocked}
				loading={submitting}
				loadingText={t("shop.buyer.submitting")}
			>
				{t("shop.buyer.submit")}
			</Button>
		</form>
	);
}
