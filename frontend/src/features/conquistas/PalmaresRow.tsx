import { Disclosure, PhotoGrid, ResponsiveImage } from "@/components/ui";
import { pt, t } from "@/i18n";
import type { Conquista } from "./conquistas";

const TIER_LABEL: Record<Conquista["tier"], string> = {
	title: pt.pages.conquistas.tierTitle,
	final: pt.pages.conquistas.tierFinal,
	podium: pt.pages.conquistas.tierPodium,
	participation: pt.pages.conquistas.tierParticipation,
};

/** One result as a row that opens to show the team's photos and who played. */
export function PalmaresRow({ result }: Readonly<{ result: Conquista }>) {
	const photos = result.gallery ?? [];
	const squad = result.squad ?? [];
	const staff = result.staff ?? [];
	const thumbnail = photos[0];
	const empty = photos.length === 0 && squad.length === 0 && staff.length === 0;

	return (
		<Disclosure
			summary={
				<span className="grid grid-cols-[5.5rem_1fr] items-center gap-x-4 sm:grid-cols-[8.5rem_1fr_8.5rem]">
					<span
						className={`font-display text-2xl font-bold leading-none sm:text-3xl ${result.season ? "text-primary" : "text-text-muted"}`}
					>
						{result.season ?? "–"}
					</span>
					<span className="min-w-0">
						<span className="text-headline-sm block text-on-surface">{result.name}</span>
						<span className="text-body-sm block text-text-muted">{TIER_LABEL[result.tier]}</span>
					</span>
					<span className="relative hidden h-[4.5rem] sm:block">
						{thumbnail && (
							<>
								<ResponsiveImage
									src={thumbnail.src}
									alt=""
									sizes="136px"
									className="size-full rounded-sm object-cover"
								/>
								{photos.length > 1 && (
									<span className="absolute right-1.5 top-1.5 rounded-full bg-white px-2 py-0.5 text-xs text-navy">
										+{photos.length - 1}
									</span>
								)}
							</>
						)}
					</span>
				</span>
			}
		>
			<div className="flex flex-col gap-6 sm:pl-[9.5rem]">
				{empty && <p className="text-body-md text-text-muted">{t("pages.conquistas.empty")}</p>}
				{photos.length > 0 && <PhotoGrid images={[...photos]} columns={3} />}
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
