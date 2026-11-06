import { useState } from "react";
import { updateTeamTactics } from "@/api/coachTeams";
import { BulletListField } from "@/components/form/BulletListField";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";

const MAX_TACTICS = 6;

interface TeamTacticsFieldProps {
	readonly teamId: string;
	readonly tactics: readonly string[];
	readonly onChange: (tactics: string[]) => void;
}

/** The systems the team plays, offered on the bench and on a game's plan. */
export function TeamTacticsField({ teamId, tactics, onChange }: TeamTacticsFieldProps) {
	const [draft, setDraft] = useState<string[]>([...tactics]);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const save = async () => {
		setSaving(true);
		setError(null);
		try {
			const saved = await updateTeamTactics(teamId, draft);
			setDraft(saved.tactics);
			onChange(saved.tactics);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.tactics.saveError"));
		} finally {
			setSaving(false);
		}
	};

	return (
		<div className="max-w-xs space-y-2">
			<p className="text-sm font-medium text-on-surface">{t("coach.tactics.label")}</p>
			<BulletListField
				label={t("coach.tactics.label")}
				value={draft}
				onChange={setDraft}
				maxItems={MAX_TACTICS}
				addLabel={t("coach.tactics.add")}
			/>
			{error && <Alert>{error}</Alert>}
			<Button
				size="sm"
				variant="outline"
				disabled={saving || draft.join() === tactics.join()}
				onClick={save}
			>
				{t("coach.tactics.save")}
			</Button>
		</div>
	);
}
