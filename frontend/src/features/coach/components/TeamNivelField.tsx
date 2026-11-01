import { useState } from "react";
import { updateTeamNivel } from "@/api/coachTeams";
import type { Nivel } from "@/api/teams";
import { NIVELS } from "@/api/teams";
import { SelectField } from "@/components/form/SelectField";
import { Alert } from "@/components/ui/Alert";
import { t } from "@/i18n";

interface TeamNivelFieldProps {
	readonly teamId: string;
	readonly nivel: Nivel | null;
	readonly onChange: (nivel: Nivel | null) => void;
}

/** The team's nível de desempenho: it starts from the escalão and the coach can change it. */
export function TeamNivelField({ teamId, nivel, onChange }: TeamNivelFieldProps) {
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const choose = async (next: string) => {
		setSaving(true);
		setError(null);
		try {
			const saved = await updateTeamNivel(teamId, next as Nivel);
			onChange(saved.nivel);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.nivel.saveError"));
		} finally {
			setSaving(false);
		}
	};

	return (
		<div className="max-w-xs space-y-2">
			<SelectField
				label={t("coach.nivel.label")}
				value={nivel ?? ""}
				onChange={choose}
				disabled={saving}
				options={NIVELS.map((value) => ({ value, label: t(`coach.nivel.${value}`) }))}
			/>
			<p className="text-xs text-text-light">{t("coach.nivel.hint")}</p>
			{error && <Alert>{error}</Alert>}
		</div>
	);
}
