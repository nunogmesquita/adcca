import { Section } from "@/components/ui";
import { FeriasPosters } from "@/features/ferias-desportivas/components/FeriasPosters";
import { useOpenFeriasEditions } from "@/features/ferias-desportivas/useOpenFeriasEditions";

/** The Cartaz of the Férias Desportivas edition that is open, under the hero; nothing otherwise. */
export function FeriasPosterSection() {
	const editions = useOpenFeriasEditions();
	if (!editions.some((e) => e.posterUrl)) return null;
	return (
		<Section tone="dim">
			<FeriasPosters editions={editions} linkTo="/inscricoes/ferias-desportivas" />
		</Section>
	);
}
