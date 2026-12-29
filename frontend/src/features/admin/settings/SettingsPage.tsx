import type React from "react";
import { useCallback, useEffect, useState } from "react";
import { fetchSeasons, type Season } from "@/api/seasons";
import { type AssociationSettings, fetchSettings, updateSettings } from "@/api/settings";
import { LoadError, LoadingState, PageHeader } from "@/components/ui";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { BirthdayEmailSection } from "./components/BirthdayEmailSection";
import { CalendarLinksSection } from "./components/CalendarLinksSection";
import { CollapsibleGroup } from "./components/CollapsibleSection";
import { DiscountsSection } from "./components/DiscountsSection";
import { NotificationsSection } from "./components/NotificationsSection";
import { PaymentsSection } from "./components/PaymentsSection";
import { SchedulesContentSection } from "./components/SchedulesContentSection";
import { SeasonsSection } from "./components/SeasonsSection";
import { SportsLocationsSection } from "./components/SportsLocationsSection";
import { WhatsAppLinksSection } from "./components/WhatsAppLinksSection";

/** Which fields each section owns. The API takes every setting at once. */
const SECTION_FIELDS = {
	discounts: [
		"siblingDiscount",
		"multiActivityDiscount",
		"coachChildDiscount",
		"siblingMultiActivityCumulative",
		"siblingCoachChildCumulative",
		"multiActivityCoachChildCumulative",
		"educatorChildDiscount",
		"siblingEducatorChildCumulative",
		"multiActivityEducatorChildCumulative",
		"coachChildEducatorChildCumulative",
	],
	payments: [
		"paymentDayOfMonth",
		"paymentDueDays",
		"paymentGraceDays",
		"paymentReminderIntervalDays",
	],
	birthday: ["birthdayEmailEnabled"],
	schedulesContent: ["schedulesInfoItems"],
} as const satisfies Record<string, readonly (keyof AssociationSettings)[]>;

type SettingsSection = keyof typeof SECTION_FIELDS;

function sectionValues(
	settings: AssociationSettings,
	section: SettingsSection,
): Partial<AssociationSettings> {
	return Object.fromEntries(SECTION_FIELDS[section].map((field) => [field, settings[field]]));
}

export function SettingsPage() {
	const [form, setForm] = useState<AssociationSettings | null>(null);
	// What the server holds. A save sends this plus one section, so another section's unsaved
	// draft is never saved along with it.
	const [saved, setSaved] = useState<AssociationSettings | null>(null);
	const [settingsMsg, setSettingsMsg] = useState<{
		ok: boolean;
		text: string;
		source?: string;
	} | null>(null);
	const [savingSource, setSavingSource] = useState<string | null>(null);
	const [seasons, setSeasons] = useState<Season[]>([]);

	const [loadFailed, setLoadFailed] = useState(false);

	const load = useCallback(() => {
		setLoadFailed(false);
		Promise.all([fetchSettings(), fetchSeasons()]).then(
			([settings, allSeasons]) => {
				setForm(settings);
				setSaved(settings);
				setSeasons(allSeasons);
			},
			() => setLoadFailed(true),
		);
	}, []);

	useEffect(load, [load]);

	function createSaveHandler(source: SettingsSection) {
		return async (e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) => {
			e.preventDefault();
			if (!form || !saved || savingSource) return;
			setSavingSource(source);
			setSettingsMsg(null);
			try {
				const result = await updateSettings({ ...saved, ...sectionValues(form, source) });
				setSaved(result);
				setForm((current) => current && { ...current, ...sectionValues(result, source) });
				setSettingsMsg({ ok: true, text: t("admin.settings.savedSuccess"), source });
			} catch (err) {
				setSettingsMsg({
					ok: false,
					text: errorMessage(err, t("admin.settings.errorSave")),
					source,
				});
			}
			setSavingSource(null);
		};
	}

	if (!form) return loadFailed ? <LoadError onRetry={load} /> : <LoadingState />;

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

			{/* Money first, two cards to a row stretched to the same height so tops and bottoms line up.
			    The seasons and the birthday email run the full width, each in its own row, because
			    their heights differ too much to share one. */}
			<div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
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
				<div className="lg:col-span-2">
					<SeasonsSection />
				</div>
				<div className="lg:col-span-2">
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
				<CalendarLinksSection />
				<NotificationsSection />
			</CollapsibleGroup>
		</div>
	);
}
