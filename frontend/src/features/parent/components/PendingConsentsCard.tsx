import { useState } from "react";
import { type PortalChildSummary, updatePortalConsents } from "@/api/parentPortal";
import { Alert, Button } from "@/components/ui";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";

interface PendingConsentsCardProps {
	child: PortalChildSummary;
	onAnswered: () => void;
}

/**
 * The declarations the enrolment form asks, for a child the club enrolled itself: the two required
 * ones and the optional image one. Until they are accepted the club has no record of them.
 */
export function PendingConsentsCard({ child, onAnswered }: Readonly<PendingConsentsCardProps>) {
	const [cancel, setCancel] = useState(false);
	const [data, setData] = useState(false);
	const [image, setImage] = useState(false);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function save() {
		setSaving(true);
		setError(null);
		try {
			await updatePortalConsents(child.id, { cancel, data, image });
			onAnswered();
		} catch (err) {
			setError(errorMessage(err, t("parent.consents.pendingError")));
			setSaving(false);
		}
	}

	const box = (
		checked: boolean,
		onChange: (v: boolean) => void,
		text: string,
		required: boolean,
	) => (
		<label className="flex items-start gap-2 text-sm text-on-surface">
			<input
				type="checkbox"
				className="checkbox-primary mt-1 shrink-0"
				checked={checked}
				onChange={(e) => onChange(e.target.checked)}
			/>
			<span>
				{text}
				{required && <span className="text-status-danger-text"> *</span>}
			</span>
		</label>
	);

	return (
		<section
			aria-labelledby={`consents-${child.id}`}
			className="space-y-3 rounded-lg border border-status-warning-text/30 bg-status-warning-bg p-4"
		>
			<h2 id={`consents-${child.id}`} className="text-base font-semibold text-on-surface">
				{t("parent.consents.pendingTitle", { name: child.name })}
			</h2>
			<p className="text-sm text-text-light">{t("parent.consents.pendingText")}</p>
			{box(cancel, setCancel, t("enrollment.stepSummary.consentCancel"), true)}
			{box(data, setData, t("enrollment.stepSummary.consentData"), true)}
			{box(image, setImage, t("enrollment.stepSummary.consentImage"), false)}
			{error && <Alert>{error}</Alert>}
			<Button onClick={save} disabled={!cancel || !data} loading={saving}>
				{t("parent.consents.pendingSave")}
			</Button>
		</section>
	);
}
