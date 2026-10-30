import type React from "react";
import { useEffect, useState } from "react";
import {
	type AssociationSettings,
	fetchSeasons,
	fetchSettings,
	type Season,
	updateSettings,
} from "@/api/admin";
import { PageHeader } from "@/components/ui";
import { t } from "@/i18n";
import { BirthdayEmailSection } from "./components/BirthdayEmailSection";
import { CollapsibleGroup } from "./components/CollapsibleSection";
import { DiscountsSection } from "./components/DiscountsSection";
import { EquipmentPricesSection } from "./components/EquipmentPricesSection";
import { PaymentsSection } from "./components/PaymentsSection";
import { SchedulesContentSection } from "./components/SchedulesContentSection";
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
			<PageHeader title={t("admin.settings.title")} />

			{activeSeason && (
				<div className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-text-light">
					{t("admin.settings.activeSeason")}{" "}
					<strong className="text-on-surface">{activeSeason.name}</strong>
				</div>
			)}

			{/* Cards of different lengths: each keeps its own height instead of padding out. */}
			<div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
				<div className="flex flex-col gap-6">
					<DiscountsSection
						form={form}
						onChange={setForm}
						onSave={createSaveHandler("discounts")}
						loading={savingSource === "discounts"}
						message={settingsMsg?.source === "discounts" ? settingsMsg : null}
					/>
					<PaymentsSection
						form={form}
						onChange={setForm}
						onSave={createSaveHandler("payments")}
						loading={savingSource === "payments"}
						message={settingsMsg?.source === "payments" ? settingsMsg : null}
					/>
				</div>
				<div className="flex flex-col gap-6">
					<SeasonsSection />
					<BirthdayEmailSection
						form={form}
						onChange={setForm}
						onSave={createSaveHandler("birthday")}
						loading={savingSource === "birthday"}
						message={settingsMsg?.source === "birthday" ? settingsMsg : null}
					/>
				</div>
			</div>
			<CollapsibleGroup>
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
			</CollapsibleGroup>
		</div>
	);
}
