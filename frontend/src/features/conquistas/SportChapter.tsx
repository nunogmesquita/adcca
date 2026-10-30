import { Link } from "react-router";
import { ResponsiveImage, Section } from "@/components/ui";
import { MODALIDADES } from "@/features/modalidades/modalidades";
import { pt, t } from "@/i18n";
import {
	CONQUISTAS,
	CONQUISTAS_PATH,
	type Conquista,
	type ConquistaSport,
	isTitle,
	resultsOf,
} from "./conquistas";

interface SportChapterProps {
	readonly sport: ConquistaSport;
	readonly tone: "surface" | "dim";
	readonly list?: readonly Conquista[];
}

/** One sport's results: titles first, the latest of them leading, then finals and presences. */
export function SportChapter({ sport, tone, list = CONQUISTAS }: SportChapterProps) {
	const titles = resultsOf(sport, "title", list);
	const finals = resultsOf(sport, "final", list);
	const participations = resultsOf(sport, "participation", list);
	const lead = titles.find(isTitle);
	const photo = lead?.image?.src ?? MODALIDADES.find(({ key }) => key === sport)?.image;

	return (
		// The anchor sits outside the band so it can clear the fixed header.
		<div id={sport} className="scroll-mt-20">
			<Section title={pt.pages.modalidades[sport].title} tone={tone} spacing="md">
				<div className="grid gap-8 lg:grid-cols-5 lg:gap-12">
					{photo && (
						<ResponsiveImage
							src={photo}
							alt=""
							sizes="(min-width: 1024px) 40vw, 100vw"
							className="aspect-[4/3] w-full object-cover grayscale lg:col-span-2"
						/>
					)}
					<div className="flex flex-col gap-8 lg:col-span-3">
						<ResultGroup title={t("pages.conquistas.titles")} results={titles} leadFirst />
						<ResultGroup title={t("pages.conquistas.finals")} results={finals} />
						<ResultGroup title={t("pages.conquistas.participations")} results={participations} />
					</div>
				</div>
			</Section>
		</div>
	);
}

interface ResultGroupProps {
	readonly title: string;
	readonly results: readonly Conquista[];
	/** Sets the first result larger than the rest. */
	readonly leadFirst?: boolean;
}

function ResultGroup({ title, results, leadFirst = false }: ResultGroupProps) {
	if (results.length === 0) return null;

	return (
		<section>
			<h3 className="text-label mb-2 text-on-surface">{title}</h3>
			<ul className="text-start hyphens-manual">
				{results.map((result, index) => (
					<li
						key={`${result.name}-${result.season ?? ""}`}
						className="flex flex-col gap-1 border-t border-outline-variant py-4 sm:flex-row sm:items-baseline sm:gap-6"
					>
						{result.season && (
							<span className="text-body-sm shrink-0 text-on-surface-variant sm:w-24">
								{result.season}
							</span>
						)}
						<ResultName result={result} lead={leadFirst && index === 0} />
					</li>
				))}
			</ul>
		</section>
	);
}

function ResultName({ result, lead }: Readonly<{ result: Conquista; lead: boolean }>) {
	const className = lead ? "text-headline-sm text-on-surface" : "text-body-md text-on-surface";

	if (isTitle(result) && result.slug) {
		return (
			<Link
				to={`${CONQUISTAS_PATH}/${result.slug}`}
				className={`${className} underline underline-offset-4 transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none`}
			>
				{result.name}
			</Link>
		);
	}
	return <span className={className}>{result.name}</span>;
}
