import { useEffect, useState } from "react";
import { fetchPlaybookSources, type PlaybookSource } from "@/api/coachPlaybook";
import { Button } from "@/components/ui";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { t } from "@/i18n";

interface PlaybookStartProps {
	readonly teamId: string;
	readonly busy: boolean;
	readonly onTemplate: () => void;
	readonly onCopy: (teamId: string) => void;
}

/** Before a team has a caderno: start from the eight chapters, or copy one the coach already has. */
export function PlaybookStart({ teamId, busy, onTemplate, onCopy }: PlaybookStartProps) {
	const [sources, setSources] = useState<PlaybookSource[]>([]);
	const [source, setSource] = useState("");

	useEffect(() => {
		fetchPlaybookSources(teamId)
			.then((found) => {
				setSources(found);
				setSource(found[0]?.teamId ?? "");
			})
			.catch(reportRequestFailure);
	}, [teamId]);

	return (
		<section
			className="max-w-2xl rounded-xl border border-outline-variant bg-surface p-6"
			aria-labelledby="playbook-start"
		>
			<h2 id="playbook-start" className="text-xl font-bold text-navy-ink">
				{t("coach.playbook.startTitle")}
			</h2>
			<p className="mt-2 text-base text-on-surface-variant">{t("coach.playbook.startHint")}</p>
			<div className="mt-5 flex flex-wrap items-end gap-3">
				<Button onClick={onTemplate} disabled={busy}>
					{t("coach.playbook.startTemplate")}
				</Button>
				{sources.length > 0 ? (
					<>
						<label className="flex flex-col gap-1.5 text-sm font-semibold">
							{t("coach.playbook.copyFrom")}
							<select
								className="min-h-11 rounded-lg border border-outline bg-surface px-3 text-base font-normal"
								value={source}
								onChange={(e) => setSource(e.target.value)}
							>
								{sources.map((s) => (
									<option key={s.teamId} value={s.teamId}>
										{t("coach.playbook.copySource", {
											team: s.teamName,
											season: s.season,
											moves: s.moves,
										})}
									</option>
								))}
							</select>
						</label>
						<Button variant="outline" onClick={() => onCopy(source)} disabled={busy || !source}>
							{t("coach.playbook.copy")}
						</Button>
					</>
				) : null}
			</div>
		</section>
	);
}
