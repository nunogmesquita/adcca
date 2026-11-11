import { useEffect, useState } from "react";
import type { FunctionDocSource } from "@/api/coachTeams";
import { EmptyState, LoadingState } from "@/components/ui";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";

interface CopyFunctionDocDialogProps {
	/** Teams, of any season, whose document of this kind can be copied. */
	readonly loadSources: () => Promise<FunctionDocSource[]>;
	/** Copies the chosen team's document; a rejection is shown here and the dialog stays open. */
	readonly onCopy: (sourceTeamId: string) => Promise<void>;
	readonly onClose: () => void;
}

/** Picks another team (any season) to copy its Funções document from. */
export function CopyFunctionDocDialog({
	loadSources,
	onCopy,
	onClose,
}: CopyFunctionDocDialogProps) {
	const [sources, setSources] = useState<FunctionDocSource[] | null>(null);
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
				setError(err instanceof Error ? err.message : t("coach.functions.copyError"));
			});
		return () => {
			cancelled = true;
		};
	}, [loadSources]);

	const submit = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		if (!picked) return;
		setSaving(true);
		setError(null);
		try {
			await onCopy(picked);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.functions.copyError"));
		} finally {
			setSaving(false);
		}
	};

	return (
		<Dialog open onClose={onClose} title={t("coach.functions.copyTitle")} maxWidth="max-w-lg">
			<form onSubmit={submit}>
				<p className="text-sm text-text-light">{t("coach.functions.copyHint")}</p>
				{error && <Alert className="mt-3">{error}</Alert>}

				{sources === null && <LoadingState className="mt-4" />}
				{sources?.length === 0 && !error && (
					<EmptyState variant="section" message={t("coach.functions.copyEmpty")} className="mt-4" />
				)}
				{sources && sources.length > 0 && (
					<fieldset className="mt-4">
						<legend className="sr-only">{t("coach.functions.copyTitle")}</legend>
						<ul className="max-h-64 divide-y divide-border overflow-y-auto rounded-lg border border-border">
							{sources.map((source) => (
								<li key={source.teamId}>
									<label className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 transition hover:bg-surface-dim has-[:checked]:bg-primary/10">
										<input
											type="radio"
											name="source"
											value={source.teamId}
											checked={picked === source.teamId}
											onChange={() => setPicked(source.teamId)}
											className="h-4 w-4 accent-primary"
										/>
										<span className="min-w-0">
											<span className="block truncate text-sm font-medium text-on-surface">
												{source.teamName}
											</span>
											<span className="block text-xs text-text-light">
												{t("coach.functions.sourceLine", {
													sport: source.sport,
													level: source.level,
													season: source.season,
												})}
											</span>
										</span>
									</label>
								</li>
							))}
						</ul>
						<p className="mt-2 text-xs text-text-light">{t("coach.functions.copyReplaces")}</p>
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
						{t("coach.functions.copyConfirm")}
					</Button>
				</DialogFooter>
			</form>
		</Dialog>
	);
}
