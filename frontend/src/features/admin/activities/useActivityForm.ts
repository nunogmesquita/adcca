import { useCallback, useState } from "react";
import { createSport, fetchLocations, fetchPrograms, fetchSports } from "@/api/activities";
import { type Coach, createCoach, fetchCoaches, type Gender } from "@/api/coaches";
import { fetchKitGroups, type KitGroupResponse } from "@/api/equipment";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { type ActivityFormValues, EMPTY_ACTIVITY } from "./activityForm";

/** What the form's dropdowns offer. */
interface ActivityLists {
	sports: string[];
	locations: string[];
	programs: string[];
	coaches: Coach[];
	kits: KitGroupResponse[];
}

const NO_LISTS: ActivityLists = { sports: [], locations: [], programs: [], coaches: [], kits: [] };

export type ActivityForm = ReturnType<typeof useActivityForm>;

/** An activity being created or edited: its values, and the lists its dropdowns offer. */
export function useActivityForm(initial: Partial<ActivityFormValues> = {}) {
	const [values, setValues] = useState<ActivityFormValues>({ ...EMPTY_ACTIVITY, ...initial });
	const [lists, setLists] = useState(NO_LISTS);

	const change = useCallback(
		(changes: Partial<ActivityFormValues>) => setValues((v) => ({ ...v, ...changes })),
		[],
	);

	/** A list that fails to load shows the global error toast. */
	const loadLists = useCallback(() => {
		const load = <K extends keyof ActivityLists>(key: K, list: Promise<ActivityLists[K]>) =>
			list.then((loaded) => setLists((l) => ({ ...l, [key]: loaded }))).catch(reportRequestFailure);
		load("sports", fetchSports());
		load("locations", fetchLocations());
		load("programs", fetchPrograms());
		load("coaches", fetchCoaches());
		load("kits", fetchKitGroups());
	}, []);

	/** Creates a sport and picks it. */
	const addSport = async (label: string) => {
		const sport = await createSport(label);
		setLists((l) => ({ ...l, sports: [...l.sports, sport] }));
		change({ sport, level: "" });
	};

	/** Creates a coach of the activity's sport and picks them. */
	const addCoach = async (fullName: string, gender: Gender) => {
		const coach = await createCoach({ fullName, gender, sports: [values.sport] });
		setLists((l) => ({ ...l, coaches: [...l.coaches, coach] }));
		change({ coachId: coach.id });
	};

	return { values, change, lists, loadLists, addSport, addCoach };
}
