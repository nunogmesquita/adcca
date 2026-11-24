import { useEffect, useState } from "react";
import { fetchAthletesWithoutImageConsent } from "@/api/athletes";
import { NoImageConsentNotice, type NoImageConsentPerson } from "@/components/ui";

/** Beside a news photo field: this season's athletes who must not appear in published photos. */
export function NewsImageConsentNotice() {
	const [people, setPeople] = useState<NoImageConsentPerson[]>([]);
	useEffect(() => {
		// A missing list must not block the news form: the notice simply stays hidden.
		fetchAthletesWithoutImageConsent()
			.then(setPeople)
			.catch(() => setPeople([]));
	}, []);
	return <NoImageConsentNotice people={people} className="mt-2" />;
}
