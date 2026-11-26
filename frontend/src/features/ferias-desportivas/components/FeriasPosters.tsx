import { Link } from "react-router";
import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { t } from "@/i18n";

interface FeriasPostersProps {
	readonly editions: readonly FeriasDesportivasEdition[];
	/** Where a click on a poster goes (the sign-up); the poster is a plain image without it. */
	readonly linkTo?: string;
}

/** The Cartaz of every edition that is open for sign-up and has one; nothing when none does. */
export function FeriasPosters({ editions, linkTo }: FeriasPostersProps) {
	const posters = editions.filter((e) => e.isOpen && e.posterUrl);
	if (posters.length === 0) return null;

	return (
		<ul className="flex flex-wrap items-start justify-center gap-6">
			{posters.map((edition) => {
				const image = (
					<img
						src={edition.posterUrl ?? undefined}
						alt={t("ferias.poster.alt", { name: edition.name })}
						className="h-auto max-h-[36rem] w-auto max-w-full border border-outline shadow-sm"
					/>
				);
				return (
					<li key={edition.id} className="max-w-sm">
						{linkTo ? (
							<Link to={linkTo} aria-label={t("ferias.poster.enroll", { name: edition.name })}>
								{image}
							</Link>
						) : (
							image
						)}
					</li>
				);
			})}
		</ul>
	);
}
