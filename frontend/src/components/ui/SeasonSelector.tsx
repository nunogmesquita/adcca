import type { Season } from "@/api/admin.ts";
import { t } from "@/i18n";

interface SeasonSelectorProps {
	seasons: Season[];
	selected: string;
	onSelect: (season: string) => void;
}

export function SeasonSelector({ seasons, selected, onSelect }: Readonly<SeasonSelectorProps>) {
	return (
		<select
			value={selected}
			onChange={(e) => onSelect(e.target.value)}
			className="min-h-8 rounded-md border border-border bg-surface px-2 py-0.5 text-xs text-text-muted pointer-coarse:min-h-11"
			aria-label={t("admin.shared.seasonSelector")}
		>
			{/* Without an active season nothing is preselected; make that visible and selectable */}
			{!selected && (
				<option value="" disabled>
					{t("admin.shared.seasonSelector")}
				</option>
			)}
			{seasons.map((s) => (
				<option key={s.id} value={s.name}>
					{s.name} {s.active ? t("admin.shared.seasonActive") : ""}
				</option>
			))}
		</select>
	);
}
