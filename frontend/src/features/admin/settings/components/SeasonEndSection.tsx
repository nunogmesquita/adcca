import type React from "react";
import type { AssociationSettings } from "@/api/settings";
import { Button } from "@/components/ui";
import { t } from "@/i18n";
import { Feedback } from "./Feedback";

const MONTH_KEYS = [
	"JANUARY",
	"FEBRUARY",
	"MARCH",
	"APRIL",
	"MAY",
	"JUNE",
	"JULY",
	"AUGUST",
	"SEPTEMBER",
	"OCTOBER",
	"NOVEMBER",
	"DECEMBER",
] as const;

interface SeasonEndSectionProps {
	form: AssociationSettings;
	onChange: (form: AssociationSettings) => void;
	onSave: (e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) => void;
	loading: boolean;
	message: { ok: boolean; text: string } | null;
}

export function SeasonEndSection({
	form,
	onChange,
	onSave,
	loading,
	message,
}: Readonly<SeasonEndSectionProps>) {
	return (
		<section className="flex flex-col rounded-xl border border-border bg-surface p-6 shadow-sm">
			<h2 className="mb-1 text-sm font-semibold text-on-surface-variant">
				{t("admin.settings.seasonEnd.title")}
			</h2>
			<p className="mb-4 text-xs text-text-light">{t("admin.settings.seasonEnd.description")}</p>
			<form onSubmit={onSave} className="flex flex-col">
				<div className="flex flex-wrap items-end gap-3">
					<label className="flex flex-col gap-1 text-xs text-text-light" htmlFor="season-end-day">
						{t("admin.settings.seasonEnd.day")}
						<input
							id="season-end-day"
							type="number"
							min={1}
							max={31}
							value={form.seasonEndDay}
							onChange={(e) => onChange({ ...form, seasonEndDay: Number(e.target.value) })}
							className="form-input w-20"
						/>
					</label>
					<label className="flex flex-col gap-1 text-xs text-text-light" htmlFor="season-end-month">
						{t("admin.settings.seasonEnd.month")}
						<select
							id="season-end-month"
							value={form.seasonEndMonth}
							onChange={(e) => onChange({ ...form, seasonEndMonth: Number(e.target.value) })}
							className="form-input"
						>
							{MONTH_KEYS.map((key, index) => (
								<option key={key} value={index + 1}>
									{t(`data.months.${key}` as never)}
								</option>
							))}
						</select>
					</label>
				</div>

				<div className="pt-4 space-y-3">
					{message && <Feedback ok={message.ok} text={message.text} />}
					<Button type="submit" loading={loading} loadingText={t("common.saving")}>
						{t("common.save")}
					</Button>
				</div>
			</form>
		</section>
	);
}
