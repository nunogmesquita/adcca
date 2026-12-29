import { useEffect, useState } from "react";
import { Button, EmptyState, LoadingState } from "@/components/ui";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { CollapsibleSection } from "./CollapsibleSection";

/** One activity and the link it keeps for this section. */
export interface ActivityLinkRow {
	readonly activityId: string;
	readonly sport: string;
	readonly level: string;
	readonly link: string | null;
}

interface ActivityLinksSectionProps {
	readonly title: string;
	/** Shown in the field while editing, e.g. "https://chat.whatsapp.com/...". */
	readonly placeholder: string;
	readonly load: () => Promise<ActivityLinkRow[]>;
	/** Saves the link (null clears it) and returns the row as stored. */
	readonly save: (activityId: string, link: string | null) => Promise<ActivityLinkRow>;
}

/**
 * One link per activity of the season (a WhatsApp group, a Google Calendar), each edited in its
 * row. Shared by the Configurações sections that keep such links.
 */
export function ActivityLinksSection({
	title,
	placeholder,
	load,
	save,
}: ActivityLinksSectionProps) {
	const [rows, setRows] = useState<ActivityLinkRow[]>([]);
	const [loading, setLoading] = useState(true);
	const [editingId, setEditingId] = useState<string | null>(null);
	const [editValue, setEditValue] = useState("");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		load()
			.then(setRows)
			.catch(reportRequestFailure)
			.finally(() => setLoading(false));
	}, [load]);

	function edit(row: ActivityLinkRow) {
		setEditingId(row.activityId);
		setEditValue(row.link ?? "");
		setError(null);
	}

	function cancel() {
		setEditingId(null);
		setEditValue("");
		setError(null);
	}

	async function submit(activityId: string) {
		setSaving(true);
		setError(null);
		try {
			const updated = await save(activityId, editValue.trim() || null);
			setRows((prev) => prev.map((row) => (row.activityId === activityId ? updated : row)));
			setEditingId(null);
			setEditValue("");
		} catch (err) {
			setError(errorMessage(err, t("admin.settings.activityLinks.saveError")));
		} finally {
			setSaving(false);
		}
	}

	function linkCell(row: ActivityLinkRow) {
		if (editingId === row.activityId) {
			return (
				<>
					<input
						type="url"
						value={editValue}
						onChange={(e) => setEditValue(e.target.value)}
						placeholder={placeholder}
						aria-label={`${t("admin.settings.activityLinks.colLink")} ${row.sport} ${row.level}`}
						className="form-input w-full text-xs"
					/>
					{error && (
						<p role="alert" className="mt-1 text-xs text-status-danger-text">
							{error}
						</p>
					)}
				</>
			);
		}
		if (row.link) {
			return (
				<a
					href={row.link}
					target="_blank"
					rel="noopener noreferrer"
					className="break-all text-primary hover:underline"
				>
					{row.link.length > 40 ? `${row.link.slice(0, 40)}...` : row.link}
				</a>
			);
		}
		return (
			<span className="italic text-text-light">{t("admin.settings.activityLinks.noLink")}</span>
		);
	}

	function content() {
		if (loading) return <LoadingState />;
		if (rows.length === 0) {
			return (
				<EmptyState variant="section" message={t("admin.settings.activityLinks.noActivities")} />
			);
		}
		return (
			<div className="overflow-x-auto">
				<table className="w-full text-sm">
					<thead>
						<tr className="border-b border-border text-start text-xs text-text-light">
							<th className="pb-2 pr-4 font-medium">
								{t("admin.settings.activityLinks.colSport")}
							</th>
							<th className="pb-2 pr-4 font-medium">
								{t("admin.settings.activityLinks.colLevel")}
							</th>
							<th className="pb-2 pr-4 font-medium">{t("admin.settings.activityLinks.colLink")}</th>
							<th className="pb-2 font-medium">{t("admin.settings.activityLinks.colActions")}</th>
						</tr>
					</thead>
					<tbody className="divide-y divide-border">
						{rows.map((row) => (
							<tr key={row.activityId}>
								<td className="py-2 pr-4 text-on-surface">{row.sport}</td>
								<td className="py-2 pr-4 text-on-surface">{row.level}</td>
								<td className="py-2 pr-4">{linkCell(row)}</td>
								<td className="py-2">
									{editingId === row.activityId ? (
										<div className="flex gap-1">
											<Button
												size="sm"
												onClick={() => submit(row.activityId)}
												loading={saving}
												loadingText={t("common.saving")}
											>
												{t("common.save")}
											</Button>
											<Button variant="ghost" size="sm" onClick={cancel}>
												{t("common.cancel")}
											</Button>
										</div>
									) : (
										<Button variant="ghost" size="sm" onClick={() => edit(row)}>
											{t("common.edit")}
										</Button>
									)}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		);
	}

	return <CollapsibleSection title={title}>{content()}</CollapsibleSection>;
}
