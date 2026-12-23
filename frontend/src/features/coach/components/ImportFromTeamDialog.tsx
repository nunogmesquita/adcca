import { useEffect, useState } from "react";
import type { ImportSource } from "@/api/coachTeams";
import { EmptyState, LoadingState } from "@/components/ui";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";

interface ImportFromTeamDialogProps {
	/** Teams of the same sport, any season and any coach, newest season first. */
	readonly loadSources: () => Promise<ImportSource[]>;
	/** Imports the chosen team's version; a rejection is shown here and the dialog stays open. */
	readonly onImport: (source: ImportSource) => Promise<void>;
	readonly onClose: () => void;
	/** What the import brings, in a sentence. */
	readonly hint: string;
	/** What it replaces, such as "o aquecimento", when the team has its own; left out, nothing is lost. */
	readonly replaces?: string;
	/** There are changes on screen not yet saved, which the import drops. */
	readonly unsaved?: boolean;
}

/** Picks another team, of any season and any coach, to import its Caderno tático, Aquecimento or Funções from. */
export function ImportFromTeamDialog({
	loadSources,
	onImport,
	onClose,
	hint,
	replaces,
	unsaved = false,
}: ImportFromTeamDialogProps) {
	const [sources, setSources] = useState<ImportSource[] | null>(null);
	const [picked, setPicked] = useState<string | null>(null);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		loadSources()
			.then((found) => {
				if (!cancelled) setSources(found);
			})
			.catch((err) => {
				if (cancelled) return;
				setSources([]);
				setError(err instanceof Error ? err.message : t("coach.importTeam.error"));
			});
		return () => {
			cancelled = true;
		};
	}, [loadSources]);

	const submit = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		const source = sources?.find((s) => s.teamId === picked);
		if (!source) return;
		setSaving(true);
		setError(null);
		try {
			await onImport(source);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.importTeam.error"));
		} finally {
			setSaving(false);
		}
	};

	const seasons = [...new Set((sources ?? []).map((s) => s.season))];

	return (
		<Dialog open onClose={onClose} title={t("coach.importTeam.title")} maxWidth="max-w-lg">
			<form onSubmit={submit}>
				<p className="text-sm text-text-light">{hint}</p>
				{error && <Alert className="mt-3">{error}</Alert>}

				{sources === null && <LoadingState className="mt-4" />}
				{sources?.length === 0 && !error && (
					<EmptyState variant="section" message={t("coach.importTeam.empty")} className="mt-4" />
				)}
				{sources && sources.length > 0 && (
					<fieldset className="mt-4">
						<legend className="sr-only">{t("coach.importTeam.title")}</legend>
						<div className="max-h-80 overflow-y-auto rounded-lg border border-border">
							{seasons.map((season) => (
								<section key={season} aria-label={t("coach.importTeam.season", { season })}>
									<h3 className="sticky top-0 bg-surface-dim px-3 py-1.5 text-xs font-semibold text-text-light">
										{t("coach.importTeam.season", { season })}
									</h3>
									<ul className="divide-y divide-border">
										{sources
											.filter((s) => s.season === season)
											.map((source) => (
												<li key={source.teamId}>
													<label className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 transition hover:bg-surface-dim has-[:checked]:bg-surface-container">
														<input
															type="radio"
															name="source"
															value={source.teamId}
															checked={picked === source.teamId}
															onChange={() => setPicked(source.teamId)}
															className="h-4 w-4 accent-navy-fill"
														/>
														<span className="min-w-0">
															<span className="block truncate text-sm font-medium text-on-surface">
																{source.teamName}
															</span>
															<span className="block text-xs text-text-light">
																{source.coaches.length > 0
																	? t("coach.importTeam.line", {
																			level: source.level,
																			coaches: source.coaches.join(", "),
																		})
																	: source.level}
															</span>
														</span>
													</label>
												</li>
											))}
									</ul>
								</section>
							))}
						</div>
						{(replaces || unsaved) && (
							<Alert tone="warning" className="mt-3">
								{[
									replaces ? t("coach.importTeam.replaces", { what: replaces }) : null,
									unsaved ? t("coach.importTeam.unsaved") : null,
								]
									.filter(Boolean)
									.join(" ")}
							</Alert>
						)}
					</fieldset>
				)}

				<DialogFooter>
					<Button type="button" variant="outline" onClick={onClose}>
						{t("common.cancel")}
					</Button>
					<Button
						type="submit"
						loading={saving}
						loadingText={t("common.saving")}
						disabled={saving || !picked}
					>
						{t("coach.importTeam.confirm")}
					</Button>
				</DialogFooter>
			</form>
		</Dialog>
	);
}
