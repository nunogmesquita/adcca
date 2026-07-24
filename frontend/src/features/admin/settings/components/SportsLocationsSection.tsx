import { useEffect, useState } from "react";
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
		<section className="rounded-xl border border-border bg-white p-6 shadow-sm">
			<h2 className="mb-4 text-sm font-semibold text-gray-700">Modalidades, Locais e Programas</h2>
			<div className="grid grid-cols-1 gap-6 md:grid-cols-3">
				<EditableList
					title="Modalidades"
					items={sports}
					onAdd={async (n) => {
						await createSport(n);
						setSports(await fetchSports());
					}}
					onDelete={async (n) => {
						await deleteSport(n);
						setSports(await fetchSports());
					}}
					placeholder="Ex: Futsal"
					deleteWarning="Todas as atividades e inscrições associadas serão eliminadas."
				/>
				<EditableList
					title="Locais"
					items={locations}
					onAdd={async (n) => {
						await createLocation(n);
						setLocations(await fetchLocations());
					}}
					onDelete={async (n) => {
						await deleteLocation(n);
						setLocations(await fetchLocations());
					}}
					placeholder="Ex: Pavilhão"
				/>
				<EditableList
					title="Programas"
					items={programs}
					onAdd={async (n) => {
						await createProgram(n);
						setPrograms(await fetchPrograms());
					}}
					onDelete={async (n) => {
						await deleteProgram(n);
						setPrograms(await fetchPrograms());
					}}
					placeholder="Ex: Regular"
				/>
			</div>
		</section>
	);
}
