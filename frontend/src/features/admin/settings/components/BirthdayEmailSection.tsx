import type React from "react";
import type { AssociationSettings } from "@/api/settings";
import { Button } from "@/components/ui";
import { Alert } from "@/components/ui/Alert";
import { t } from "@/i18n";

interface BirthdayEmailSectionProps {
	form: AssociationSettings;
	onChange: (form: AssociationSettings) => void;
	onSave: (e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) => void;
	loading: boolean;
	message: { ok: boolean; text: string } | null;
}

export function BirthdayEmailSection({
	form,
	onChange,
	onSave,
	loading,
	message,
}: Readonly<BirthdayEmailSectionProps>) {
	return (
		<section className="flex h-full flex-col rounded-xl border border-border bg-surface p-6 shadow-sm">
			<h2 className="mb-4 text-sm font-semibold text-on-surface-variant">
				{t("admin.settings.birthdayEmail.title")}
			</h2>
			<form onSubmit={onSave} className="flex flex-1 flex-col">
				<div>
					<label className="flex cursor-pointer items-center gap-3" htmlFor="birthday-email-toggle">
						<input
							id="birthday-email-toggle"
							type="checkbox"
							checked={form.birthdayEmailEnabled}
							onChange={(e) => onChange({ ...form, birthdayEmailEnabled: e.target.checked })}
							className="checkbox-primary"
						/>
						<span className="text-sm text-on-surface">
							{t("admin.settings.birthdayEmail.toggle")}
						</span>
					</label>
					<p className="mt-1 ml-7 text-xs text-text-light">
						{t("admin.settings.birthdayEmail.description")}
					</p>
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
