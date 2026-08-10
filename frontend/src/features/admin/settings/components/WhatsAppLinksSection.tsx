import { useEffect, useState } from "react";
import { fetchWhatsAppLinks, updateWhatsAppLink, type WhatsAppLinkItem } from "@/api/activities";
import { Button } from "@/components/ui";
import { t } from "@/i18n";
import { CollapsibleSection } from "./CollapsibleSection";

export function WhatsAppLinksSection() {
	const [links, setLinks] = useState<WhatsAppLinkItem[]>([]);
	const [loading, setLoading] = useState(true);
	const [editingId, setEditingId] = useState<string | null>(null);
	const [editValue, setEditValue] = useState("");
	const [saving, setSaving] = useState(false);

	useEffect(() => {
		fetchWhatsAppLinks()
			.then(setLinks)
			.finally(() => setLoading(false));
	}, []);

	function handleEdit(item: WhatsAppLinkItem) {
		setEditingId(item.activityId);
		setEditValue(item.whatsappGroupLink || "");
	}

	function handleCancel() {
		setEditingId(null);
		setEditValue("");
	}

	async function handleSave(activityId: string) {
		setSaving(true);
		try {
			const updated = await updateWhatsAppLink(activityId, editValue.trim() || null);
			setLinks((prev) => prev.map((item) => (item.activityId === activityId ? updated : item)));
			setEditingId(null);
			setEditValue("");
		} finally {
			setSaving(false);
		}
	}

	return (
		<CollapsibleSection title={t("admin.settings.whatsapp.title")}>
			{loading ? (
				<p className="text-sm text-text-light">{t("common.loading")}</p>
			) : links.length === 0 ? (
				<p className="text-sm text-text-light">{t("admin.settings.whatsapp.noActivities")}</p>
			) : (
				<div className="overflow-x-auto">
					<table className="w-full text-sm">
						<thead>
							<tr className="border-b border-border text-left text-xs text-text-light">
								<th className="pb-2 pr-4 font-medium">{t("admin.settings.whatsapp.colSport")}</th>
								<th className="pb-2 pr-4 font-medium">{t("admin.settings.whatsapp.colLevel")}</th>
								<th className="pb-2 pr-4 font-medium">{t("admin.settings.whatsapp.colLink")}</th>
								<th className="pb-2 font-medium">{t("admin.settings.whatsapp.colActions")}</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-border">
							{links.map((item) => (
								<tr key={item.activityId}>
									<td className="py-2 pr-4 text-gray-800">{item.sport}</td>
									<td className="py-2 pr-4 text-gray-800">{item.level}</td>
									<td className="py-2 pr-4">
										{editingId === item.activityId ? (
											<input
												type="url"
												value={editValue}
												onChange={(e) => setEditValue(e.target.value)}
												placeholder="https://chat.whatsapp.com/..."
												className="form-input text-xs w-full"
											/>
										) : item.whatsappGroupLink ? (
											<a
												href={item.whatsappGroupLink}
												target="_blank"
												rel="noopener noreferrer"
												className="text-primary hover:underline break-all"
											>
												{item.whatsappGroupLink.length > 40
													? `${item.whatsappGroupLink.slice(0, 40)}...`
													: item.whatsappGroupLink}
											</a>
										) : (
											<span className="text-text-light italic">
												{t("admin.settings.whatsapp.noLink")}
											</span>
										)}
									</td>
									<td className="py-2">
										{editingId === item.activityId ? (
											<div className="flex gap-1">
												<Button
													size="sm"
													onClick={() => handleSave(item.activityId)}
													loading={saving}
													loadingText={t("common.saving")}
												>
													{t("common.save")}
												</Button>
												<Button variant="ghost" size="sm" onClick={handleCancel}>
													{t("common.cancel")}
												</Button>
											</div>
										) : (
											<Button variant="ghost" size="sm" onClick={() => handleEdit(item)}>
												{t("common.edit")}
											</Button>
										)}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}
		</CollapsibleSection>
	);
}
