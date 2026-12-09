import { Button } from "@/components/ui";
import { t } from "@/i18n";

interface PlaybookStartProps {
	readonly busy: boolean;
	readonly onTemplate: () => void;
	readonly onImport: () => void;
}

/** Before a team has a caderno: start from the eight chapters, or import another team's. */
export function PlaybookStart({ busy, onTemplate, onImport }: PlaybookStartProps) {
	return (
		<section
			className="max-w-2xl rounded-xl border border-outline-variant bg-surface p-6"
			aria-labelledby="playbook-start"
		>
			<h2 id="playbook-start" className="text-xl font-bold text-navy-ink">
				{t("coach.playbook.startTitle")}
			</h2>
			<p className="mt-2 text-base text-on-surface-variant">{t("coach.playbook.startHint")}</p>
			<div className="mt-5 flex flex-wrap gap-3">
				<Button onClick={onTemplate} disabled={busy}>
					{t("coach.playbook.startTemplate")}
				</Button>
				<Button variant="outline" onClick={onImport} disabled={busy}>
					{t("coach.importTeam.open")}
				</Button>
			</div>
		</section>
	);
}
