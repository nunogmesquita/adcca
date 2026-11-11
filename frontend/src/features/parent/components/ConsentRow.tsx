import { useState } from "react";
import { updatePortalConsents } from "@/api/parentPortal";
import { Alert, ConfirmDialog } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/utils/schoolYear";
import { useSaveState } from "./useSaveState";

interface ConsentRowProps {
	athleteId: string;
	childName: string;
	given: boolean;
	at: string | null;
	/** Archived children cannot be changed, but their consents still show. */
	editable: boolean;
	onChanged: () => void;
}

/** A consent with a button to withdraw or give it; withdrawing is as easy as giving. */
export function ConsentRow({
	athleteId,
	childName,
	given,
	at,
	editable,
	onChanged,
}: Readonly<ConsentRowProps>) {
	const [asking, setAsking] = useState(false);
	const save = useSaveState();
	const label = t("parent.child.imageConsent");
	const detail = !given
		? t("parent.child.consentNotGiven")
		: at
			? t("parent.child.consentGiven", { date: formatDate(at) })
			: t("parent.child.consentGivenNoDate");
	const what = label.toLowerCase();

	return (
		<li className="flex items-center gap-3 py-2.5">
			<span aria-hidden="true" className="material-symbols-outlined text-on-surface-variant">
				{given ? "check_circle" : "do_not_disturb_on"}
			</span>
			<span className="flex-1">
				<span className="block text-sm text-on-surface">{label}</span>
				<span className="block text-xs text-text-light">{detail}</span>
			</span>
			{editable && (
				<button
					type="button"
					onClick={() => setAsking(true)}
					className="min-h-11 cursor-pointer px-2 text-sm font-semibold text-primary hover:underline"
				>
					{given ? t("parent.consent.withdraw") : t("parent.consent.give")}
				</button>
			)}
			<ConfirmDialog
				open={asking}
				title={
					given
						? t("parent.consent.withdrawTitle", { what })
						: t("parent.consent.giveTitle", { what })
				}
				message={t("parent.consent.imageText", { name: childName })}
				confirmLabel={given ? t("parent.consent.withdraw") : t("parent.consent.give")}
				variant={given ? "danger" : "primary"}
				loading={save.busy}
				onCancel={() => setAsking(false)}
				onConfirm={async () => {
					const ok = await save.run(() => updatePortalConsents(athleteId, { image: !given }));
					if (ok) {
						setAsking(false);
						onChanged();
					}
				}}
			>
				{given && <p className="text-sm text-text-light">{t("parent.consent.withdrawNote")}</p>}
				{save.error && <Alert>{save.error}</Alert>}
			</ConfirmDialog>
		</li>
	);
}
