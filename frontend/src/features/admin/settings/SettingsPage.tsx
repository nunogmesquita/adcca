import type React from "react";
import { useEffect, useState } from "react";
import {
	type AssociationSettings,
	fetchSeasons,
	fetchSettings,
	type Season,
	updateSettings,
} from "@/api/admin";
import { t } from "@/i18n";
import { AdminInviteSection } from "./components/AdminInviteSection";
import { DiscountsSection } from "./components/DiscountsSection";
import { EmailTemplatesSection } from "./components/EmailTemplatesSection";
import { EquipmentPricesSection } from "./components/EquipmentPricesSection";
import { SeasonsSection } from "./components/SeasonsSection";
import { SportsLocationsSection } from "./components/SportsLocationsSection";

export function SettingsPage() {
	const [form, setForm] = useState<AssociationSettings | null>(null);
	const [settingsMsg, setSettingsMsg] = useState<{ ok: boolean; text: string } | null>(null);
	const [settingsLoading, setSettingsLoading] = useState(false);
	const [seasons, setSeasons] = useState<Season[]>([]);

	useEffect(() => {
		fetchSettings().then(setForm);
		fetchSeasons().then(setSeasons);
	}, []);

	async function handleSaveSettings(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		if (!form) return;
		setSettingsLoading(true);
		setSettingsMsg(null);
		try {
			const saved = await updateSettings(form);
			setForm(saved);
			setSettingsMsg({ ok: true, text: t("admin.settings.savedSuccess") });
		} catch (err) {
			setSettingsMsg({
				ok: false,
				text: err instanceof Error ? err.message : t("admin.settings.errorSave"),
			});
		}
		setSettingsLoading(false);
	}

	if (!form) return <p className="text-sm text-text-light">{t("common.loading")}</p>;

	const activeSeason = seasons.find((s) => s.active);

	return (
		<div className="space-y-6">
			<h1 className="font-heading text-xl font-semibold text-gray-800">
				{t("admin.settings.title")}
			</h1>

			{activeSeason && (
				<div className="rounded-lg border border-border bg-white px-4 py-3 text-sm text-text-light">
					{t("admin.settings.activeSeason")}{" "}
					<strong className="text-gray-800">{activeSeason.name}</strong>
				</div>
			)}

			<div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
				<DiscountsSection
					form={form}
					onChange={setForm}
					onSave={handleSaveSettings}
					loading={settingsLoading}
					message={settingsMsg}
				/>
				<SeasonsSection />
			</div>

			<SportsLocationsSection />
			<EquipmentPricesSection />
			<EmailTemplatesSection />
			<AdminInviteSection />
		</div>
	);
}
