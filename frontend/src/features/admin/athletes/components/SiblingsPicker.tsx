import type { ParentSearchAthlete } from "@/api/parents";
import { AthleteTypeahead } from "@/components/form";
import { Avatar, ICONS } from "@/components/ui";
import { IconButton } from "@/components/ui/IconButton";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { initials } from "@/utils/initials";

interface SiblingsPickerProps {
	readonly value: ParentSearchAthlete[];
	readonly onChange: (siblings: ParentSearchAthlete[]) => void;
}

/** The brothers and sisters of a new athlete, looked up among the athletes on file. */
export function SiblingsPicker({ value, onChange }: SiblingsPickerProps) {
	return (
		<div className="space-y-3">
			{value.length > 0 && (
				<div className="flex flex-wrap gap-2">
					{value.map((sibling) => (
						<div
							key={sibling.id}
							className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2"
						>
							<Avatar
								initial={initials(sibling.name)}
								photoUrl={sibling.photoUrl ?? null}
								alt=""
								size="sm"
							/>
							<div>
								<span className="text-sm font-medium">{sibling.name}</span>
								<span className="ml-2 text-xs text-text-light">
									{formatDate(sibling.birthDate)}
								</span>
							</div>
							<IconButton
								icon={ICONS.remove}
								label={t("common.remove")}
								tone="danger"
								onClick={() => onChange(value.filter((s) => s.id !== sibling.id))}
							/>
						</div>
					))}
				</div>
			)}

			<div>
				<p className="mb-2 text-xs text-text-light">{t("admin.athletes.form.siblingsHint")}</p>
				<AthleteTypeahead
					placeholder={t("admin.athletes.siblings.searchPlaceholder")}
					noResultsText={t("admin.athletes.siblings.noResults")}
					excludeIds={value.map((s) => s.id)}
					onSelect={({ id, name, birthDate, photoUrl }) =>
						onChange([...value, { id, name, birthDate, photoUrl }])
					}
				/>
			</div>
		</div>
	);
}
