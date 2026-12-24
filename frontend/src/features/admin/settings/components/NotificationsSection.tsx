import { useCallback, useEffect, useState } from "react";
import {
	type AdminNotificationKind,
	type AdminNotificationPreference,
	type AdminNotificationSettings,
	fetchNotificationSettings,
	updateNotificationSettings,
} from "@/api/settings";
import { Alert, LoadError, LoadingState, ToggleSwitch } from "@/components/ui";
import { ADMIN_NOTIFICATIONS_CHANGED } from "@/hooks/useAdminNotifications";
import { t } from "@/i18n";
import { CollapsibleSection } from "./CollapsibleSection";

type Group = "people" | "discounts" | "money" | "sport" | "camps" | "shop";

/** The bell's kinds, grouped so the list reads by subject. */
const GROUPS: ReadonlyArray<readonly [Group, readonly AdminNotificationKind[]]> = [
	[
		"people",
		[
			"DUPLICATES",
			"CC_EXPIRY",
			"GUARDIAN_CC_EXPIRY",
			"WAITLIST",
			"PARENT_CHANGES",
			"EMAIL_CHANGE_REQUESTS",
			"PARENT_ARCHIVED",
			"PARENT_REACTIVATED",
		],
	],
	["discounts", ["SIBLING_CLAIMS", "COACH_CHILD_CLAIMS", "EDUCATOR_CHILD_CLAIMS"]],
	["money", ["CANCELLED_TO_SETTLE", "KITS_ABOVE_PRICE"]],
	["sport", ["TEAM_CC_EXPIRY", "UNPLACED", "GAMES_MISSING_RESULT"]],
	[
		"camps",
		["CAMP_BILLING_GAPS", "CAMP_REFUNDS", "FERIAS_SIBLING_CLAIMS", "FERIAS_EDUCATOR_CLAIMS"],
	],
	["shop", ["SHOP_ORDERS", "SHOP_REFUNDS"]],
];

/** Shown in the bell and on the dashboard, but never counted in the badge. */
const INFORMATIVE: ReadonlySet<AdminNotificationKind> = new Set([
	"PARENT_ARCHIVED",
	"PARENT_REACTIVATED",
	"UNPLACED",
]);

type Channel = "inBell" | "byEmail";

/**
 * Per kind of bell notification: whether the bell (and the dashboard) shows it, and whether the
 * club's notification address gets an email when a new one appears. Each switch saves at once.
 */
export function NotificationsSection() {
	const [settings, setSettings] = useState<AdminNotificationSettings | null>(null);
	const [saving, setSaving] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);

	const [loadFailed, setLoadFailed] = useState(false);

	const load = useCallback(() => {
		setLoadFailed(false);
		fetchNotificationSettings()
			.then(setSettings)
			.catch(() => setLoadFailed(true));
	}, []);

	useEffect(load, [load]);

	async function change(pref: AdminNotificationPreference, channel: Channel, value: boolean) {
		if (!settings) return;
		const next = { ...pref, [channel]: value };
		const previous = settings;
		setSettings({
			...settings,
			kinds: settings.kinds.map((k) => (k.kind === pref.kind ? next : k)),
		});
		setSaving(`${pref.kind}:${channel}`);
		setError(null);
		try {
			setSettings(await updateNotificationSettings([next]));
			if (channel === "inBell") window.dispatchEvent(new Event(ADMIN_NOTIFICATIONS_CHANGED));
		} catch {
			setSettings(previous);
			setError(t("admin.settings.notifications.saveError"));
		} finally {
			setSaving(null);
		}
	}

	function toggle(pref: AdminNotificationPreference, channel: Channel) {
		const kind = t(`admin.settings.notifications.kinds.${pref.kind}`);
		return (
			<ToggleSwitch
				checked={pref[channel]}
				onChange={(value) => change(pref, channel, value)}
				disabled={saving === `${pref.kind}:${channel}`}
				aria-label={t(
					channel === "inBell"
						? "admin.settings.notifications.bellLabel"
						: "admin.settings.notifications.emailLabel",
					{ kind },
				)}
			/>
		);
	}

	function content() {
		if (!settings) return loadFailed ? <LoadError onRetry={load} /> : <LoadingState />;
		const byKind = new Map(settings.kinds.map((k) => [k.kind, k]));
		return (
			<div className="space-y-4">
				<p className="text-sm text-text-light">{t("admin.settings.notifications.intro")}</p>
				{settings.emailRecipient ? (
					<Alert tone="info">
						{t("admin.settings.notifications.emailTo", { email: settings.emailRecipient })}
					</Alert>
				) : (
					<Alert tone="warning">{t("admin.settings.notifications.emailOff")}</Alert>
				)}
				{error && <Alert>{error}</Alert>}
				<table className="w-full text-sm">
					<thead>
						<tr className="border-b border-border text-start text-xs text-text-light">
							<th className="pb-2 pr-4 text-start font-medium">
								{t("admin.settings.notifications.colKind")}
							</th>
							<th className="w-14 pb-2 text-center font-medium sm:w-20">
								{t("admin.settings.notifications.colBell")}
							</th>
							<th className="w-14 pb-2 text-center font-medium sm:w-20">
								{t("admin.settings.notifications.colEmail")}
							</th>
						</tr>
					</thead>
					{GROUPS.map(([group, kinds]) => (
						<tbody key={group} className="divide-y divide-border">
							<tr>
								<th
									colSpan={3}
									scope="colgroup"
									className="pb-1 pt-4 text-start text-xs font-semibold uppercase tracking-wide text-text-light"
								>
									{t(`admin.settings.notifications.groups.${group}`)}
								</th>
							</tr>
							{kinds.map((kind) => {
								const pref = byKind.get(kind);
								if (!pref) return null;
								return (
									<tr key={kind}>
										<td className="py-2.5 pr-4 text-on-surface">
											{t(`admin.settings.notifications.kinds.${kind}`)}
											{INFORMATIVE.has(kind) && (
												<span className="block text-xs text-text-light">
													{t("admin.settings.notifications.informative")}
												</span>
											)}
										</td>
										<td className="py-2.5 text-center align-middle">{toggle(pref, "inBell")}</td>
										<td className="py-2.5 text-center align-middle">{toggle(pref, "byEmail")}</td>
									</tr>
								);
							})}
						</tbody>
					))}
				</table>
			</div>
		);
	}

	return (
		<CollapsibleSection title={t("admin.settings.notifications.title")}>
			{content()}
		</CollapsibleSection>
	);
}
