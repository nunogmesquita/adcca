import { t } from "@/i18n";
import { SettingsCard, type SettingsSectionProps } from "./SettingsCard";

export function BirthdayEmailSection({ form, onChange, ...save }: SettingsSectionProps) {
	return (
		<SettingsCard title={t("admin.settings.birthdayEmail.title")} {...save}>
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
		</SettingsCard>
	);
}
