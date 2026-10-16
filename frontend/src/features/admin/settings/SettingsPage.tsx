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
import { BirthdayEmailSection } from "./components/BirthdayEmailSection";
import { BlackoutsSection } from "./components/BlackoutsSection";
import { DiscountsSection } from "./components/DiscountsSection";
import { EquipmentPricesSection } from "./components/EquipmentPricesSection";
import { SchedulesContentSection } from "./components/SchedulesContentSection";
import { SeasonEndSection } from "./components/SeasonEndSection";
import { SeasonsSection } from "./components/SeasonsSection";
import { SportsLocationsSection } from "./components/SportsLocationsSection";
import { WhatsAppLinksSection } from "./components/WhatsAppLinksSection";

export function SettingsPage() {
	const [form, setForm] = useState<AssociationSettings | null>(null);
	const [settingsMsg, setSettingsMsg] = useState<{
		ok: boolean;
		text: string;
		source?: string;
	} | null>(null);
	const [savingSource, setSavingSource] = useState<string | null>(null);
	const [seasons, setSeasons] = useState<Season[]>([]);

	useEffect(() => {
		fetchSettings().then(setForm);
		fetchSeasons().then(setSeasons);
	}, []);

	function createSaveHandler(source: string) {
		return async (e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) => {
			e.preventDefault();
			if (!form) return;
			setSavingSource(source);
			setSettingsMsg(null);
			try {
				const saved = await updateSettings(form);
				setForm(saved);
				setSettingsMsg({ ok: true, text: t("admin.settings.savedSuccess"), source });
			} catch (err) {
				setSettingsMsg({
					ok: false,
					text: err instanceof Error ? err.message : t("admin.settings.errorSave"),
					source,
				});
			}
			setSavingSource(null);
		};
	}

	if (!form) return <p className="text-sm text-text-light">{t("common.loading")}</p>;

	const activeSeason = seasons.find((s) => s.active);

	return (
		<div className="space-y-6">
			<h1 className="font-heading text-xl font-semibold text-on-surface">
				{t("admin.settings.title")}
			</h1>

			{activeSeason && (
				<div className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-text-light">
					{t("admin.settings.activeSeason")}{" "}
					<strong className="text-on-surface">{activeSeason.name}</strong>
				</div>
			)}

			<div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
				<DiscountsSection
					form={form}
					onChange={setForm}
					onSave={createSaveHandler("discounts")}
					loading={savingSource === "discounts"}
					message={settingsMsg?.source === "discounts" ? settingsMsg : null}
				/>
				<div className="flex flex-col gap-6">
					<SeasonsSection />
					{activeSeason && <BlackoutsSection season={activeSeason.name} />}
					<SeasonEndSection
						form={form}
						onChange={setForm}
						onSave={createSaveHandler("seasonEnd")}
						loading={savingSource === "seasonEnd"}
						message={settingsMsg?.source === "seasonEnd" ? settingsMsg : null}
					/>
					<BirthdayEmailSection
						form={form}
						onChange={setForm}
						onSave={createSaveHandler("birthday")}
						loading={savingSource === "birthday"}
						message={settingsMsg?.source === "birthday" ? settingsMsg : null}
					/>
				</div>
			</div>
			<SchedulesContentSection
				form={form}
				onChange={setForm}
				onSave={createSaveHandler("schedulesContent")}
				loading={savingSource === "schedulesContent"}
				message={settingsMsg?.source === "schedulesContent" ? settingsMsg : null}
			/>
			<SportsLocationsSection />
			<WhatsAppLinksSection />
			<EquipmentPricesSection />
		</div>
	);
}
