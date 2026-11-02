import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { ToggleSwitch } from "@/components/ui/ToggleSwitch";
import { t } from "@/i18n";

interface PhysicalConsentSectionProps {
	readonly granted: boolean;
	/** Records the answer; a rejection is shown here and the switch stays where it was. */
	readonly onChange: (granted: boolean) => Promise<void>;
	/** The guardian's separate answer about the parents' heights. */
	readonly parentHeightsGranted?: boolean;
	readonly onParentHeightsChange?: (granted: boolean) => Promise<void>;
}

/** Whether the club may record an athlete's physical tests and training load, set by the admin. */
export function PhysicalConsentSection({
	granted,
	onChange,
	parentHeightsGranted = false,
	onParentHeightsChange,
}: PhysicalConsentSectionProps) {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const toggle = async (next: boolean, save: (granted: boolean) => Promise<void> = onChange) => {
		setBusy(true);
		setError(null);
		try {
			await save(next);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("admin.athletes.physicalConsent.error"));
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="space-y-3">
			{error && <Alert>{error}</Alert>}
			<div className="flex items-start gap-3">
				<ToggleSwitch
					size="md"
					checked={granted}
					disabled={busy}
					onChange={(next) => void toggle(next)}
					aria-label={t("admin.athletes.physicalConsent.switchLabel")}
				/>
				<p className="text-sm text-text-light">
					{granted
						? t("admin.athletes.physicalConsent.granted")
						: t("admin.athletes.physicalConsent.notGranted")}
				</p>
			</div>
			{onParentHeightsChange && (
				<div className="flex items-start gap-3">
					<ToggleSwitch
						size="md"
						checked={parentHeightsGranted}
						disabled={busy}
						onChange={(next) => void toggle(next, onParentHeightsChange)}
						aria-label={t("admin.athletes.physicalConsent.parentHeightsSwitchLabel")}
					/>
					<p className="text-sm text-text-light">
						{parentHeightsGranted
							? t("admin.athletes.physicalConsent.parentHeightsGranted")
							: t("admin.athletes.physicalConsent.parentHeightsNotGranted")}
					</p>
				</div>
			)}
		</div>
	);
}
