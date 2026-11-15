import type { GalleryTeamRef } from "@/api/gallery";
import { CheckboxField, Field } from "@/components/form";
import { t } from "@/i18n";

export interface AlbumFieldsValue {
	title: string;
	takenOn: string;
	teamIds: string[];
}

interface AlbumFieldsProps {
	readonly value: AlbumFieldsValue;
	readonly onChange: (value: AlbumFieldsValue) => void;
	/** The teams of the activity the album can be shared with; one team shows no choice. */
	readonly teams: readonly GalleryTeamRef[];
}

/** An album's title, date and teams: the same fields to create and to edit one. */
export function AlbumFields({ value, onChange, teams }: AlbumFieldsProps) {
	const toggle = (id: string, on: boolean) =>
		onChange({
			...value,
			teamIds: on ? [...value.teamIds, id] : value.teamIds.filter((teamId) => teamId !== id),
		});
	return (
		<div className="grid gap-4 sm:grid-cols-3">
			<Field
				label={t("gallery.album.title")}
				value={value.title}
				onChange={(title) => onChange({ ...value, title })}
				maxLength={120}
				required
				colSpan={2}
				placeholder={t("gallery.album.titlePlaceholder")}
			/>
			<Field
				label={t("gallery.album.takenOn")}
				type="date"
				value={value.takenOn}
				onChange={(takenOn) => onChange({ ...value, takenOn })}
				required
			/>
			{teams.length > 1 && (
				<fieldset className="sm:col-span-3">
					<legend className="text-label text-on-surface-variant">{t("gallery.album.teams")}</legend>
					<div className="-mt-3 flex flex-wrap gap-x-6">
						{teams.map((team) => (
							<CheckboxField
								key={team.id}
								label={team.name}
								checked={value.teamIds.includes(team.id)}
								onChange={(on) => toggle(team.id, on)}
							/>
						))}
					</div>
					<p className="mt-1 text-xs text-text-light">{t("gallery.album.teamsHint")}</p>
				</fieldset>
			)}
		</div>
	);
}

export function albumFieldsValid(value: AlbumFieldsValue): boolean {
	return value.title.trim().length > 0 && value.takenOn.length > 0 && value.teamIds.length > 0;
}
