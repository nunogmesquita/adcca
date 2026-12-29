import type { SeasonSelection } from "@/hooks/useSeasonSelection";
import { t } from "@/i18n";

/** The choice of season on a page that shows one at a time. */
export function SeasonSelector({ season }: Readonly<{ season: SeasonSelection }>) {
	const { seasons, selectedSeason: selected, setSelectedSeason } = season;
	return (
		<select
			value={selected}
			onChange={(e) => setSelectedSeason(e.target.value)}
			className="form-input w-auto"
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
