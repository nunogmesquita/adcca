import { FeriasPosterFeature } from "@/features/ferias-desportivas/components/FeriasPosterFeature";
import { featuredEdition } from "@/features/ferias-desportivas/posterContent";
import { useOpenFeriasEditions } from "@/features/ferias-desportivas/useOpenFeriasEditions";

/** The open Férias Desportivas edition's Cartaz, under the hero; nothing when none has one. */
export function FeriasPosterSection() {
	const edition = featuredEdition(useOpenFeriasEditions());
	return edition ? <FeriasPosterFeature edition={edition} tone="navy" /> : null;
}
