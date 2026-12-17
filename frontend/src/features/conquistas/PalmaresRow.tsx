import { useState } from "react";
import {
	Disclosure,
	ICONS,
	Icon,
	largestVariant,
	MediaLightbox,
	ResponsiveImage,
} from "@/components/ui";
import { pt, t } from "@/i18n";
import type { Conquista, ConquistaPhoto } from "./conquistas";

const TIER_LABEL: Record<Conquista["tier"], string> = {
	title: pt.pages.conquistas.tierTitle,
	final: pt.pages.conquistas.tierFinal,
	podium: pt.pages.conquistas.tierPodium,
	participation: pt.pages.conquistas.tierParticipation,
};

interface PalmaresRowProps {
	readonly result: Conquista;
	/** "title": a large row with the team's photo; "compact": one line of text, for the rest. */
	readonly size?: "title" | "compact";
}

/** One result as a row: its photo opens full size, the row itself opens to who played. */
export function PalmaresRow({ result, size = "title" }: Readonly<PalmaresRowProps>) {
	const photos = result.gallery ?? [];
	const squad = result.squad ?? [];
	const staff = result.staff ?? [];
	const compact = size === "compact";

	return (
		<Disclosure
			// Compact rows sit two to a line: fill the line's height and keep to the top, so the
			// pair's seasons, chevrons and dividers line up.
			align={compact ? "start" : "center"}
			className={compact ? "h-full" : ""}
			summary={compact ? <CompactSummary result={result} /> : <TitleSummary result={result} />}
			aside={
				compact ? (
					photos.length > 0 && <TeamPhoto photos={photos} size="compact" />
				) : (
					<TeamPhoto photos={photos} size="title" />
				)
			}
		>
			<div className={`flex flex-col gap-6 ${compact ? "sm:pl-[5.75rem]" : "sm:pl-[10.25rem]"}`}>
				{squad.length === 0 && staff.length === 0 && (
					<p className="text-body-md text-text-muted">
						{photos.length > 0 ? t("pages.conquistas.squadMissing") : t("pages.conquistas.empty")}
					</p>
				)}
				{squad.length > 0 && (
					<div>
						<h3 className="text-label mb-2 text-on-surface">{t("pages.conquistas.squad")}</h3>
						<ul className="text-body-md gap-x-8 leading-8 sm:columns-2">
							{squad.map((name) => (
								<li key={name}>{name}</li>
							))}
						</ul>
					</div>
				)}
				{staff.length > 0 && (
					<div>
						<h3 className="text-label mb-2 text-on-surface">{t("pages.conquistas.staff")}</h3>
						<p className="text-body-md">{staff.join(", ")}</p>
					</div>
				)}
			</div>
		</Disclosure>
	);
}

const PHOTO_SIZE = {
	title: { box: "h-16 w-24 sm:h-[6.5rem] sm:w-[10.5rem]", sizes: "168px" },
	compact: { box: "h-10 w-14", sizes: "56px" },
} as const;

/** The team photo beside the row; it opens full size, the others a swipe away. */
function TeamPhoto({
	photos,
	size,
}: Readonly<{ photos: readonly ConquistaPhoto[]; size: keyof typeof PHOTO_SIZE }>) {
	const [index, setIndex] = useState<number | null>(null);
	const { box, sizes } = PHOTO_SIZE[size];
	const first = photos[0];

	if (!first) {
		// Until the club sends the team's photo.
		return (
			<span
				data-testid="palmares-placeholder"
				className={`flex items-center justify-center rounded-md bg-surface-container ${box}`}
			>
				<img src="/images/logo-adcca-96.webp" alt="" className="size-8 opacity-40 sm:size-10" />
			</span>
		);
	}

	return (
		<>
			<button
				type="button"
				onClick={() => setIndex(0)}
				aria-label={t("common.viewImage", { alt: first.alt })}
				className={`relative block cursor-zoom-in overflow-hidden rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-ink ${box}`}
			>
				<ResponsiveImage src={first.src} alt="" sizes={sizes} className="size-full object-cover" />
				{photos.length > 1 && (
					<span className="absolute right-1.5 top-1.5 rounded-full bg-white px-2 py-0.5 text-xs text-navy">
						+{photos.length - 1}
					</span>
				)}
			</button>
			<MediaLightbox
				items={photos.map((photo) => ({
					kind: "PHOTO",
					src: largestVariant(photo.src),
					alt: photo.alt,
				}))}
				index={index}
				onIndexChange={setIndex}
				onClose={() => setIndex(null)}
			/>
		</>
	);
}

function Season({ season, className }: Readonly<{ season?: string; className: string }>) {
	return <span className={className}>{season ?? "–"}</span>;
}

/** A title: big red season and a trophy over the name. */
function TitleSummary({ result }: Readonly<{ result: Conquista }>) {
	return (
		<span className="grid grid-cols-1 items-center gap-x-6 gap-y-1 sm:grid-cols-[8.75rem_1fr]">
			<Season
				season={result.season}
				className="font-display text-2xl font-extrabold leading-none text-primary sm:text-4xl"
			/>
			<span className="min-w-0">
				<span className="text-label flex items-center gap-2 uppercase tracking-wide text-primary-dark">
					<Icon name={ICONS.trophy} size={18} />
					{TIER_LABEL[result.tier]}
				</span>
				<span className="mt-1 block text-xl font-bold leading-tight text-on-surface sm:text-2xl">
					{result.name}
				</span>
			</span>
		</span>
	);
}

/** Anything short of a title: season and name on one line. */
function CompactSummary({ result }: Readonly<{ result: Conquista }>) {
	return (
		<span className="grid grid-cols-[5rem_1fr] items-baseline gap-x-3 leading-6">
			<Season season={result.season} className="text-body-sm font-semibold text-text-muted" />
			<span className="text-body-md text-on-surface">
				{result.name} <span className="text-text-muted">· {TIER_LABEL[result.tier]}</span>
			</span>
		</span>
	);
}
