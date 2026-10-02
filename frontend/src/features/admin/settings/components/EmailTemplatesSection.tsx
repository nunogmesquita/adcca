import { useEffect, useState } from "react";
import { type EmailTemplate, fetchEmailTemplates, updateEmailTemplate } from "@/api/emailTemplates";
import { Button } from "@/components/ui";
import { t } from "@/i18n";
import { CollapsibleSection } from "./CollapsibleSection";

const TEMPLATE_LABELS: Record<string, string> = {
	PAYMENT_NOTIFICATION: t("admin.settings.emailTemplates.paymentNotification"),
	PAYMENT_RECEIPT: t("admin.settings.emailTemplates.paymentReceipt"),
	ENROLLMENT_CONFIRMATION: t("admin.settings.emailTemplates.enrollmentConfirmation"),
	COLONIA_ENROLLMENT_CONFIRMATION: t("admin.settings.emailTemplates.coloniaConfirmation"),
	FERIAS_ENROLLMENT_CONFIRMATION: t("admin.settings.emailTemplates.feriasConfirmation"),
	EQUIPMENT_ORDER_CONFIRMATION: t("admin.settings.emailTemplates.equipmentConfirmation"),
	BIRTHDAY_CONGRATULATIONS: t("admin.settings.emailTemplates.birthdayCongratulations"),
	ENROLLMENT_WAITLIST_OPENING: t("admin.settings.emailTemplates.waitlistOpening"),
};

const TEMPLATE_PLACEHOLDERS: Record<string, string[]> = {
	PAYMENT_NOTIFICATION: [
		"{{parent_name}}",
		"{{amount}}",
		"{{net_amount}}",
		"{{month}}",
		"{{credit_applied}}",
		"{{pay_link}}",
		"{{line_items_table}}",
	],
	PAYMENT_RECEIPT: ["{{parent_name}}", "{{net_amount}}", "{{month}}"],
	ENROLLMENT_CONFIRMATION: [
		"{{parent_name}}",
		"{{athlete_name}}",
		"{{activities_list}}",
		"{{season}}",
	],
	COLONIA_ENROLLMENT_CONFIRMATION: [
		"{{parent_name}}",
		"{{child_name}}",
		"{{edition_name}}",
		"{{dates}}",
	],
	FERIAS_ENROLLMENT_CONFIRMATION: [
		"{{parent_name}}",
		"{{child_name}}",
		"{{edition_name}}",
		"{{tiers_list}}",
	],
	EQUIPMENT_ORDER_CONFIRMATION: ["{{parent_name}}", "{{athlete_name}}", "{{items_list}}"],
	BIRTHDAY_CONGRATULATIONS: ["{{parent_name}}", "{{athlete_name}}", "{{athlete_age}}"],
	ENROLLMENT_WAITLIST_OPENING: [
		"{{parent_name}}",
		"{{athlete_name}}",
		"{{activity}}",
		"{{season}}",
	],
};

export function EmailTemplatesSection() {
	const [templates, setTemplates] = useState<EmailTemplate[]>([]);
	const [loading, setLoading] = useState(true);
	const [editingId, setEditingId] = useState<string | null>(null);
	const [subject, setSubject] = useState("");
	const [bodyHtml, setBodyHtml] = useState("");
	const [saving, setSaving] = useState(false);
	const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

	useEffect(() => {
		fetchEmailTemplates()
			.then(setTemplates)
			.catch(() => setTemplates([]))
			.finally(() => setLoading(false));
	}, []);

	function handleEdit(template: EmailTemplate) {
		setEditingId(template.id);
		setSubject(template.subject);
		setBodyHtml(template.bodyHtml);
		setMessage(null);
	}

	function handleCancel() {
		setEditingId(null);
		setMessage(null);
	}

	async function handleSave() {
		if (!editingId) return;
		setSaving(true);
		setMessage(null);
		try {
			const updated = await updateEmailTemplate(editingId, subject, bodyHtml);
			setTemplates((prev) => prev.map((t_) => (t_.id === updated.id ? updated : t_)));
			setEditingId(null);
			setMessage({ ok: true, text: t("admin.settings.emailTemplates.savedSuccess") });
		} catch (err) {
			setMessage({
				ok: false,
				text:
					err instanceof Error
						? err.message
						: t("common.errorGeneric", { action: t("common.errorActions.save") }),
			});
		} finally {
			setSaving(false);
		}
	}

	if (loading)
		return (
			<p className="text-sm text-text-light">
				{t("admin.settings.emailTemplates.loadingTemplates")}
			</p>
		);

	return (
		<CollapsibleSection title={t("admin.settings.emailTemplates.title")}>
			{message && (
				<p className={`text-xs mb-4 ${message.ok ? "text-green-600" : "text-primary"}`}>
					{message.text}
				</p>
			)}

			{templates.map((template) => (
				<div key={template.id} className="border-t border-border pt-3">
					<div className="flex items-center justify-between mb-2">
						<span className="text-sm font-medium text-on-surface-variant">
							{TEMPLATE_LABELS[template.templateKey] ?? template.templateKey}
						</span>
						{editingId !== template.id && (
							<Button size="sm" variant="outline" onClick={() => handleEdit(template)}>
								{t("common.edit")}
							</Button>
						)}
					</div>

					{editingId === template.id ? (
						<div className="space-y-3">
							<p className="text-xs text-text-light">
								{t("admin.settings.emailTemplates.placeholdersAvailable")}{" "}
								{(TEMPLATE_PLACEHOLDERS[template.templateKey] ?? []).map((p) => (
									<code key={p} className="bg-bg-light px-1 rounded text-[10px] mr-1">
										{p}
									</code>
								))}
							</p>
							<label className="block text-xs font-medium text-text-light">
								<span>{t("admin.settings.emailTemplates.subjectLabel")}</span>
								<input
									type="text"
									value={subject}
									onChange={(e) => setSubject(e.target.value)}
									className="mt-1 w-full rounded border border-border px-3 py-1.5 text-sm"
								/>
							</label>
							<label className="block text-xs font-medium text-text-light">
								<span>{t("admin.settings.emailTemplates.bodyLabel")}</span>
								<textarea
									value={bodyHtml}
									onChange={(e) => setBodyHtml(e.target.value)}
									rows={8}
									className="mt-1 w-full rounded border border-border px-3 py-2 text-xs font-mono"
								/>
							</label>
							<div className="flex gap-2">
								<Button size="sm" onClick={handleSave} loading={saving}>
									{t("common.save")}
								</Button>
								<Button size="sm" variant="ghost" onClick={handleCancel}>
									{t("common.cancel")}
								</Button>
							</div>
						</div>
					) : (
						<div className="text-xs text-text-light">
							<p>
								<strong>{t("admin.settings.emailTemplates.subjectLabel")}:</strong>{" "}
								{template.subject}
							</p>
							{template.updatedAt && (
								<p className="mt-1">
									{t("admin.settings.emailTemplates.lastUpdated")}{" "}
									{new Date(template.updatedAt).toLocaleDateString("pt-PT")}
								</p>
							)}
						</div>
					)}
				</div>
			))}
		</CollapsibleSection>
	);
}
