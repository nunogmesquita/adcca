import { useState } from "react";
import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { Icon, ImageLightbox } from "@/components/ui";
import { t } from "@/i18n";
import { formatEditionRange, posterTitle } from "../posterContent";
import { PosterFrame } from "./PosterFrame";

/**
 * The open edition's Cartaz on the sign-up, kept small so the form stays in view: a thumbnail, what
 * and when, and a button that shows the poster whole.
 */
export function FeriasPosterStrip({ edition }: Readonly<{ edition: FeriasDesportivasEdition }>) {
	const [open, setOpen] = useState(false);
	const title = posterTitle(edition);
	const alt = t("ferias.poster.alt", { name: title });
	const src = edition.posterUrl ?? "";

	return (
		<section
			aria-label={t("ferias.poster.sectionLabel", { name: title })}
			className="flex flex-wrap items-center gap-x-7 gap-y-4 bg-navy p-5 pr-7 text-white"
		>
			<PosterFrame src={src} alt={alt} size="sm" expandable={false} />
			<div className="flex min-w-0 flex-1 basis-48 flex-col gap-2">
				<p className="font-display text-[2.75rem] font-black uppercase leading-[0.9]">{title}</p>
				<p className="text-base text-white/80">
					{t("ferias.poster.stripDetails", {
						range: formatEditionRange(edition.startDate, edition.endDate),
					})}
				</p>
			</div>
			<button
				type="button"
				onClick={() => setOpen(true)}
				className="inline-flex min-h-11 items-center gap-2 border border-white/50 px-4 text-[0.9375rem] font-semibold transition-colors hover:border-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
			>
				<Icon name="open_in_full" size={18} />
				{t("ferias.poster.view")}
			</button>
			<ImageLightbox open={open} onClose={() => setOpen(false)} src={src} alt={alt} />
		</section>
	);
}
