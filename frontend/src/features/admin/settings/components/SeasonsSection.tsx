import { useEffect, useState } from "react";
import {
	activateSeason,
	type CreateSeasonRequest,
	createSeason,
	deleteSeason,
	fetchAdminActivities,
	fetchSeasons,
	type Season,
} from "@/api/admin";
import { Badge, Button, ConfirmDialog } from "@/components/ui";
import { useActiveSeasonStatus } from "@/contexts/ActiveSeasonContext";
import { t } from "@/i18n";
import { Feedback } from "./Feedback";

export function SeasonsSection() {
	const [seasons, setSeasons] = useState<Season[]>([]);
	const [activities, setActivities] = useState<{ id: string; sport: string; level: string }[]>([]);
	const [seasonName, setSeasonName] = useState(() => {
		const y = new Date().getFullYear();
		return `${y + 1}/${y + 2}`;
	});
	const [copyFrom, setCopyFrom] = useState("");
	const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
	const [loading, setLoading] = useState(false);
	const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
	const [confirmCreate, setConfirmCreate] = useState(false);
	const [confirmDelete, setConfirmDelete] = useState<Season | null>(null);
	const [deleteLoading, setDeleteLoading] = useState(false);
	const { refresh: refreshActiveSeason } = useActiveSeasonStatus();

	useEffect(() => {
		fetchSeasons().then(setSeasons);
	}, []);
	useEffect(() => {
		if (!copyFrom) return;
		fetchAdminActivities(copyFrom).then((a) =>
			setActivities(a.map((x) => ({ id: x.id, sport: x.sport, level: x.level }))),
		);
	}, [copyFrom]);

	function toggleActivity(id: string) {
		setSelectedIds((p) => {
			const n = new Set(p);
			n.has(id) ? n.delete(id) : n.add(id);
			return n;
		});
	}

	async function handleCreate() {
		setConfirmCreate(false);
		setLoading(true);
		setMsg(null);
		try {
			const req: CreateSeasonRequest = {
				name: seasonName,
				copyFromSeason: copyFrom || undefined,
				activityIdsToCopy: copyFrom ? [...selectedIds] : undefined,
			};
			await createSeason(req);
			setSeasons(await fetchSeasons());
			setMsg({ ok: true, text: t("admin.settings.seasons.createSuccess", { name: seasonName }) });
			setCopyFrom("");
			setSelectedIds(new Set());
		} catch (e) {
			setMsg({
				ok: false,
				text: e instanceof Error ? e.message : t("admin.settings.errorCreateSeason"),
			});
		}
		setLoading(false);
	}

	async function handleDelete() {
		if (!confirmDelete) return;
		setDeleteLoading(true);
		setMsg(null);
		try {
			await deleteSeason(confirmDelete.id);
			setSeasons(await fetchSeasons());
			setMsg({
				ok: true,
				text: t("admin.settings.seasons.deleteSuccess", { name: confirmDelete.name }),
			});
		} catch (e) {
			setMsg({ ok: false, text: e instanceof Error ? e.message : t("admin.settings.errorDelete") });
		}
		setDeleteLoading(false);
		setConfirmDelete(null);
	}

	async function handleActivate(season: Season) {
		setMsg(null);
		try {
			await activateSeason(season.id);
			setSeasons(await fetchSeasons());
			refreshActiveSeason();
			setMsg({
				ok: true,
				text: t("admin.settings.seasons.activateSuccess", { name: season.name }),
			});
		} catch (e) {
			setMsg({
				ok: false,
				text: e instanceof Error ? e.message : t("admin.settings.errorGeneric"),
			});
		}
	}

	return (
		<section className="flex h-full flex-col rounded-xl border border-border bg-surface p-6 shadow-sm">
			<h2 className="mb-4 text-sm font-semibold text-on-surface-variant">
				{t("admin.settings.seasons.title")}
			</h2>
			{msg && <Feedback ok={msg.ok} text={msg.text} />}

			{/* On a wide card the seasons sit beside the form that adds one; on a narrow one they stack. */}
			<div className="@container">
				<div className={`grid gap-6 ${seasons.length > 0 ? "@2xl:grid-cols-2 @2xl:gap-10" : ""}`}>
					{seasons.length > 0 && (
						<div className="space-y-2 self-start">
							{seasons.map((s) => (
								<div
									key={s.id}
									className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
								>
									<div className="flex items-center gap-2">
										<span className="text-sm font-medium text-on-surface">{s.name}</span>
										{s.active && (
											<Badge
												variant="green"
												className="rounded-full px-2 text-[10px] font-semibold"
											>
												{t("admin.settings.seasons.active")}
											</Badge>
										)}
									</div>
									<div className="flex items-center gap-2">
										{!s.active && (
											<>
												<Button variant="ghost" size="sm" onClick={() => handleActivate(s)}>
													{t("admin.settings.seasons.setActive")}
												</Button>
												<Button variant="danger" size="sm" onClick={() => setConfirmDelete(s)}>
													{t("common.delete")}
												</Button>
											</>
										)}
									</div>
								</div>
							))}
						</div>
					)}

					<div>
						<h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-text-light">
							{t("admin.settings.seasons.createTitle")}
						</h3>
						<div className="space-y-4">
							<div>
								<label
									className="mb-1 block text-sm font-medium text-on-surface"
									htmlFor="season-name"
								>
									{t("admin.settings.seasons.nameLabel")}
								</label>
								<input
									id="season-name"
									type="text"
									value={seasonName}
									onChange={(e) => setSeasonName(e.target.value)}
									placeholder={t("admin.settings.seasons.namePlaceholder")}
									className="form-input"
								/>
							</div>
							<div>
								<label
									className="mb-1 block text-sm font-medium text-on-surface"
									htmlFor="copy-from"
								>
									{t("admin.settings.seasons.copyFrom")}
								</label>
								<select
									id="copy-from"
									value={copyFrom}
									onChange={(e) => {
										setCopyFrom(e.target.value);
										setSelectedIds(new Set());
									}}
									className="form-input"
								>
									<option value="">{t("admin.settings.seasons.noCopy")}</option>
									{seasons.map((s) => (
										<option key={s.id} value={s.name}>
											{s.name}
										</option>
									))}
								</select>
							</div>
							{copyFrom && activities.length > 0 && (
								<div>
									<div className="mb-2 flex items-center justify-between">
										<span className="text-sm font-medium text-on-surface">
											{t("admin.settings.seasons.activitiesToCopy")}
										</span>
										<div className="flex gap-2">
											<button
												type="button"
												onClick={() => setSelectedIds(new Set(activities.map((a) => a.id)))}
												className="text-xs text-primary hover:underline"
											>
												{t("admin.settings.seasons.selectAll")}
											</button>
											<button
												type="button"
												onClick={() => setSelectedIds(new Set())}
												className="text-xs text-text-light hover:underline"
											>
												{t("admin.settings.seasons.selectNone")}
											</button>
										</div>
									</div>
									<div className="max-h-48 overflow-y-auto rounded border border-border p-2">
										{activities.map((a) => (
											<label key={a.id} className="flex cursor-pointer items-center gap-2 py-1">
												<input
													type="checkbox"
													checked={selectedIds.has(a.id)}
													onChange={() => toggleActivity(a.id)}
													className="h-3.5 w-3.5 checkbox-primary"
												/>
												<span className="text-xs">
													<strong>{a.sport}</strong> — {a.level}
												</span>
											</label>
										))}
									</div>
								</div>
							)}
							<Button
								onClick={() => setConfirmCreate(true)}
								loading={loading}
								loadingText={t("admin.settings.seasons.creating")}
								disabled={!seasonName}
							>
								{t("admin.settings.seasons.createBtn")}
							</Button>
						</div>
					</div>
				</div>
			</div>

			<ConfirmDialog
				open={confirmCreate}
				title={t("admin.settings.seasons.createConfirmTitle")}
				message={t("admin.settings.seasons.createConfirmMsg", { name: seasonName })}
				confirmLabel={t("admin.settings.seasons.createBtn")}
				variant="primary"
				loading={loading}
				onConfirm={handleCreate}
				onCancel={() => setConfirmCreate(false)}
			/>
			<ConfirmDialog
				open={confirmDelete !== null}
				title={t("admin.settings.seasons.deleteTitle")}
				message={t("admin.settings.seasons.deleteConfirmMsg", { name: confirmDelete?.name ?? "" })}
				confirmLabel={t("common.delete")}
				variant="danger"
				loading={deleteLoading}
				onConfirm={handleDelete}
				onCancel={() => setConfirmDelete(null)}
			/>
		</section>
	);
}
