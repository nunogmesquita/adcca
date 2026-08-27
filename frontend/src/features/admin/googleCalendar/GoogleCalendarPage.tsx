import { useEffect, useState } from "react";
import {
	addEditor,
	fetchCalendarSettings,
	fetchEditors,
	fetchSeasonCalendar,
	type GoogleCalendarEditor,
	type GoogleCalendarSettings,
	removeEditor,
	type SeasonCalendar,
	updateCalendarSettings,
} from "@/api/googleCalendar";
import { Badge, Button, ConfirmDialog } from "@/components/ui";
import { t } from "@/i18n";

export function GoogleCalendarPage() {
	const [settings, setSettings] = useState<GoogleCalendarSettings | null>(null);
	const [editors, setEditors] = useState<GoogleCalendarEditor[]>([]);
	const [seasonCalendar, setSeasonCalendar] = useState<SeasonCalendar | null>(null);
	const [loading, setLoading] = useState(true);
	const [newEmail, setNewEmail] = useState("");
	const [addingEditor, setAddingEditor] = useState(false);
	const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
	const [saving, setSaving] = useState(false);

	useEffect(() => {
		Promise.all([fetchCalendarSettings(), fetchEditors(), fetchSeasonCalendar()])
			.then(([s, e, sc]) => {
				setSettings(s);
				setEditors(e);
				setSeasonCalendar(sc);
			})
			.finally(() => setLoading(false));
	}, []);

	async function handleToggleRevoke() {
		if (!settings) return;
		setSaving(true);
		try {
			const updated = await updateCalendarSettings(!settings.revokeCalendarOnCancel);
			setSettings(updated);
		} finally {
			setSaving(false);
		}
	}

	async function handleAddEditor() {
		if (!newEmail.trim()) return;
		setAddingEditor(true);
		try {
			const editor = await addEditor(newEmail.trim());
			setEditors((prev) => [...prev, editor]);
			setNewEmail("");
		} finally {
			setAddingEditor(false);
		}
	}

	async function handleRemoveEditor(email: string) {
		await removeEditor(email);
		setEditors((prev) => prev.filter((e) => e.email !== email));
		setDeleteTarget(null);
	}

	if (loading) return <p className="text-sm text-text-light">{t("common.loading")}</p>;

	return (
		<div className="space-y-6">
			<h1 className="font-heading text-xl font-semibold text-on-surface">
				{t("admin.googleCalendar.title")}
			</h1>

			{/* Status */}
			<section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
				<div className="flex items-center justify-between">
					<h2 className="text-sm font-semibold text-on-surface-variant">
						{t("admin.googleCalendar.status")}
					</h2>
					<Badge variant={settings?.enabled ? "green" : "gray"}>
						{settings?.enabled
							? t("admin.googleCalendar.enabled")
							: t("admin.googleCalendar.disabled")}
					</Badge>
				</div>
				{settings?.enabled && (
					<p className="mt-2 text-xs text-text-light">
						{t("admin.googleCalendar.calendarSports")}: {settings.calendarSports.join(", ")}
					</p>
				)}
			</section>

			{/* Settings */}
			<section className="rounded-xl border border-border bg-surface p-6 shadow-sm space-y-3">
				<h2 className="text-sm font-semibold text-on-surface-variant">
					{t("admin.googleCalendar.settingsTitle")}
				</h2>
				<div className="flex items-center justify-between">
					<span className="text-sm text-on-surface-variant">
						{t("admin.googleCalendar.revokeOnCancel")}
					</span>
					<button
						type="button"
						onClick={handleToggleRevoke}
						disabled={saving}
						className={`relative inline-flex h-6 w-11 cursor-pointer rounded-full transition-colors ${settings?.revokeCalendarOnCancel ? "bg-primary" : "bg-surface-container-highest"}`}
					>
						<span
							className={`inline-block h-5 w-5 transform rounded-full bg-surface shadow transition-transform mt-0.5 ${settings?.revokeCalendarOnCancel ? "translate-x-5.5" : "translate-x-0.5"}`}
						/>
					</button>
				</div>
			</section>

			{/* Editors */}
			<section className="rounded-xl border border-border bg-surface p-6 shadow-sm space-y-4">
				<h2 className="text-sm font-semibold text-on-surface-variant">
					{t("admin.googleCalendar.editorsTitle")}
				</h2>
				<p className="text-xs text-text-light">{t("admin.googleCalendar.editorsDescription")}</p>

				{editors.length > 0 && (
					<ul className="divide-y divide-border">
						{editors.map((editor) => (
							<li key={editor.id} className="flex items-center justify-between py-2">
								<span className="text-sm text-on-surface">{editor.email}</span>
								<Button variant="ghost" size="sm" onClick={() => setDeleteTarget(editor.email)}>
									{t("common.delete")}
								</Button>
							</li>
						))}
					</ul>
				)}

				<div className="flex gap-2">
					<input
						type="email"
						value={newEmail}
						onChange={(e) => setNewEmail(e.target.value)}
						placeholder={t("admin.googleCalendar.editorPlaceholder")}
						className="form-input flex-1 text-sm"
						onKeyDown={(e) => e.key === "Enter" && handleAddEditor()}
					/>
					<Button size="sm" onClick={handleAddEditor} loading={addingEditor}>
						{t("common.add")}
					</Button>
				</div>
			</section>

			{/* Season Calendar */}
			{seasonCalendar && (
				<section className="rounded-xl border border-border bg-surface p-6 shadow-sm space-y-3">
					<h2 className="text-sm font-semibold text-on-surface-variant">
						{t("admin.googleCalendar.seasonCalendarTitle")}
					</h2>
					<div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
						<div>
							<p className="text-xs text-text-light">{t("admin.googleCalendar.season")}</p>
							<p className="text-on-surface">{seasonCalendar.seasonName}</p>
						</div>
						<div>
							<p className="text-xs text-text-light">{t("admin.googleCalendar.sharedWith")}</p>
							<p className="text-on-surface">
								{seasonCalendar.sharedCount} {t("admin.googleCalendar.people")}
							</p>
						</div>
						<div>
							{seasonCalendar.googleCalendarUrl ? (
								<a
									href={seasonCalendar.googleCalendarUrl}
									target="_blank"
									rel="noopener noreferrer"
									className="text-sm text-primary hover:underline"
								>
									{t("admin.googleCalendar.openCalendar")}
								</a>
							) : (
								<span className="text-xs text-text-light italic">
									{t("admin.googleCalendar.noCalendar")}
								</span>
							)}
						</div>
					</div>
				</section>
			)}

			{/* Confirm delete editor */}
			<ConfirmDialog
				open={deleteTarget !== null}
				title={t("admin.googleCalendar.removeEditorTitle")}
				message={t("admin.googleCalendar.removeEditorMessage", { email: deleteTarget ?? "" })}
				confirmLabel={t("common.delete")}
				onConfirm={() => deleteTarget && handleRemoveEditor(deleteTarget)}
				onCancel={() => setDeleteTarget(null)}
			/>
		</div>
	);
}
