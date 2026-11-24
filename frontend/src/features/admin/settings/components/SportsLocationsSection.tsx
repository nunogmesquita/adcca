import { useEffect, useState } from "react";
import { fetchSportDeletionImpact } from "@/api/activities";
import {
	createLocation,
	createProgram,
	createSport,
	deleteLocation,
	deleteProgram,
	deleteSport,
	fetchLocations,
	fetchPrograms,
	fetchSports,
} from "@/api/admin";
import { HistoryDeleteDialog } from "@/features/admin/shared/HistoryDeleteDialog";
import { t } from "@/i18n";
import { CollapsibleSection } from "./CollapsibleSection";
import { EditableList } from "./EditableList";

export function SportsLocationsSection() {
	const [sports, setSports] = useState<string[]>([]);
	const [locations, setLocations] = useState<string[]>([]);
	const [programs, setPrograms] = useState<string[]>([]);

	useEffect(() => {
		fetchSports().then(setSports);
		fetchLocations().then(setLocations);
		fetchPrograms().then(setPrograms);
	}, []);

	return (
		<CollapsibleSection title={t("admin.settings.sportsLocations.title")}>
			<div className="grid grid-cols-1 gap-6 md:grid-cols-3">
				<EditableList
					title={t("admin.settings.sportsLocations.sports")}
					items={sports}
					onAdd={async (n) => {
						await createSport(n);
						setSports(await fetchSports());
					}}
					onDelete={async (n) => {
						await deleteSport(n);
						setSports(await fetchSports());
					}}
					placeholder={t("admin.settings.sportsLocations.sportPlaceholder")}
					renderDeleteDialog={(name, close) => (
						<HistoryDeleteDialog
							title={t("admin.settings.sportsLocations.deleteSportTitle")}
							label={name}
							loadImpact={() => fetchSportDeletionImpact(name)}
							onDelete={async (confirm) => {
								await deleteSport(name, confirm ?? undefined);
								setSports(await fetchSports());
								close();
							}}
							onCancel={close}
						/>
					)}
				/>
				<EditableList
					title={t("admin.settings.sportsLocations.locations")}
					items={locations}
					onAdd={async (n) => {
						await createLocation(n);
						setLocations(await fetchLocations());
					}}
					onDelete={async (n) => {
						await deleteLocation(n);
						setLocations(await fetchLocations());
					}}
					placeholder={t("admin.settings.sportsLocations.locationPlaceholder")}
				/>
				<EditableList
					title={t("admin.settings.sportsLocations.programs")}
					items={programs}
					onAdd={async (n) => {
						await createProgram(n);
						setPrograms(await fetchPrograms());
					}}
					onDelete={async (n) => {
						await deleteProgram(n);
						setPrograms(await fetchPrograms());
					}}
					placeholder={t("admin.settings.sportsLocations.programPlaceholder")}
				/>
			</div>
		</CollapsibleSection>
	);
}
