import { useEffect, useState } from "react";
import {
	assignSeasonCoach,
	type Coach,
	fetchCoaches,
	fetchSeasonCoaches,
	type Season,
	type SeasonCoach,
	unassignSeasonCoach,
} from "@/api/admin";
import { Button } from "@/components/ui";
import { Dialog } from "@/components/ui/Dialog";
import { t } from "@/i18n";

interface SeasonCoachesDialogProps {
	season: Season;
	onClose: () => void;
}

/**
 * Admin panel to assign/unassign coaches to a season. Coaches are global and do NOT
 * auto-transition; assignment here is a deliberate, organizational record per season.
 */
export function SeasonCoachesDialog({ season, onClose }: Readonly<SeasonCoachesDialogProps>) {
	const [assigned, setAssigned] = useState<SeasonCoach[]>([]);
	const [allCoaches, setAllCoaches] = useState<Coach[]>([]);
	const [selectedCoachId, setSelectedCoachId] = useState("");
	const [loading, setLoading] = useState(true);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		setLoading(true);
		Promise.all([fetchSeasonCoaches(season.id), fetchCoaches()])
			.then(([seasonCoaches, coaches]) => {
				setAssigned(seasonCoaches);
				setAllCoaches(coaches);
			})
			.catch((e) => setError(e instanceof Error ? e.message : t("admin.settings.errorGeneric")))
			.finally(() => setLoading(false));
	}, [season.id]);

	const assignedIds = new Set(assigned.map((c) => c.id));
	const available = allCoaches
		.filter((c) => !assignedIds.has(c.id))
		.toSorted((a, b) => a.name.localeCompare(b.name, "pt"));

	async function handleAssign() {
		if (!selectedCoachId) return;
		setBusy(true);
		setError(null);
		try {
			const updated = await assignSeasonCoach(season.id, selectedCoachId);
			setAssigned(updated);
			setSelectedCoachId("");
		} catch (e) {
			setError(e instanceof Error ? e.message : t("admin.settings.errorGeneric"));
		} finally {
			setBusy(false);
		}
	}

	async function handleUnassign(coachId: string) {
		setBusy(true);
		setError(null);
		try {
			await unassignSeasonCoach(season.id, coachId);
			setAssigned((prev) => prev.filter((c) => c.id !== coachId));
		} catch (e) {
			setError(e instanceof Error ? e.message : t("admin.settings.errorGeneric"));
		} finally {
			setBusy(false);
		}
	}

	return (
		<Dialog
			open={true}
			onClose={onClose}
			title={t("admin.settings.seasons.coaches.title", { season: season.name })}
			maxWidth="max-w-lg"
		>
			<div className="space-y-4">
				{error && <p className="text-sm text-primary">{error}</p>}

				{loading ? (
					<p className="text-sm text-text-light">{t("common.loading")}</p>
				) : (
					<>
						<div className="flex items-end gap-2">
							<div className="flex-1">
								<label
									htmlFor="season-coach-select"
									className="mb-1 block text-sm font-medium text-on-surface"
								>
									{t("admin.settings.seasons.coaches.addLabel")}
								</label>
								<select
									id="season-coach-select"
									value={selectedCoachId}
									onChange={(e) => setSelectedCoachId(e.target.value)}
									className="form-input"
									disabled={available.length === 0}
								>
									<option value="">
										{available.length === 0
											? t("admin.settings.seasons.coaches.noneAvailable")
											: t("admin.settings.seasons.coaches.selectPlaceholder")}
									</option>
									{available.map((c) => (
										<option key={c.id} value={c.id}>
											{c.name}
										</option>
									))}
								</select>
							</div>
							<Button onClick={handleAssign} disabled={!selectedCoachId || busy}>
								{t("admin.settings.seasons.coaches.add")}
							</Button>
						</div>

						<div>
							<p className="mb-2 text-xs font-medium text-text-light">
								{t("admin.settings.seasons.coaches.assignedCount", {
									count: String(assigned.length),
								})}
							</p>
							{assigned.length === 0 ? (
								<p className="text-sm text-text-light">
									{t("admin.settings.seasons.coaches.empty")}
								</p>
							) : (
								<ul className="max-h-64 space-y-1 overflow-y-auto rounded border border-border p-2">
									{assigned.map((c) => (
										<li
											key={c.id}
											className="flex items-center justify-between rounded px-2 py-1.5 hover:bg-bg-light"
										>
											<span className="text-sm">
												<strong>{c.name}</strong>
												{c.sports.length > 0 && (
													<span className="text-text-light"> — {c.sports.join(", ")}</span>
												)}
											</span>
											<Button
												variant="ghost"
												size="sm"
												onClick={() => handleUnassign(c.id)}
												disabled={busy}
											>
												{t("common.remove")}
											</Button>
										</li>
									))}
								</ul>
							)}
						</div>
					</>
				)}
			</div>
		</Dialog>
	);
}
