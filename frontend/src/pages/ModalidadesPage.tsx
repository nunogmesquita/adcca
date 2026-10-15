import { useState } from "react";
import {
	Button,
	CTABlock,
	Dialog,
	ImageLightbox,
	PageHero,
	ResponsiveImage,
} from "@/components/ui";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { pt, t } from "@/i18n";

type ModalidadeKey = "futsal" | "volleyball" | "chess" | "dance" | "gymnastics" | "swimming";

interface Modalidade {
	key: ModalidadeKey;
	image: string;
	icon: string;
}

const modalidades: Modalidade[] = [
	{ key: "futsal", image: "/images/futsal/futsal6.jpeg", icon: "sports_soccer" },
	{ key: "volleyball", image: "/images/voleibol/voleibol6.jpg", icon: "sports_volleyball" },
	{ key: "dance", image: "/images/adcca/adcca6.jpeg", icon: "theater_comedy" },
	{ key: "chess", image: "/images/xadrez/xadrez1.jpg", icon: "chess" },
	{ key: "gymnastics", image: "/images/ginastica/ginastica1.jpeg", icon: "fitness_center" },
	{ key: "swimming", image: "/images/adcca/adcca6.jpeg", icon: "pool" },
];

export function ModalidadesPage() {
	const [selectedSport, setSelectedSport] = useState<ModalidadeKey | null>(null);
	const [lightbox, setLightbox] = useState<string | null>(null);
	const { season } = useActiveSeason();

	const selectedData: ModalidadeData | null = selectedSport
		? pt.pages.modalidades[selectedSport]
		: null;

	return (
		<div>
			{/* Hero Section */}
			<PageHero
				image="/images/adcca/adcca9.jpg"
				label={t("pages.modalidades.heroLabel")}
				title={`${t("pages.modalidades.heroTitle")}`}
				subtitle={pt.pages.modalidades.heroDescription}
			/>

			{/* Modalities Grid */}
			<section className="bg-surface py-20">
				<div className="container">
					<div className="grid grid-cols-1 gap-6 md:grid-cols-2">
						{modalidades.map((modalidade, index) => {
							const data = pt.pages.modalidades[modalidade.key];
							return (
								<ModalidadeCard
									key={modalidade.key}
									index={index + 1}
									modalidade={modalidade}
									data={data}
									onViewMore={() => setSelectedSport(modalidade.key)}
									onImageClick={() => setLightbox(modalidade.image)}
								/>
							);
						})}
					</div>
				</div>
			</section>

			{/* CTA */}
			<section className="py-16">
				<div className="container">
					<CTABlock
						title={t("pages.modalidades.ctaTitle", { season: season ?? "" })}
						description={t("pages.modalidades.ctaDescription")}
						primaryAction={{ label: t("pages.modalidades.ctaEnroll"), to: "/inscricoes" }}
						secondaryAction={{ label: t("pages.modalidades.ctaSchedules"), to: "/horarios" }}
						variant="navy"
					/>
				</div>
			</section>

			{/* Detail Dialog */}
			<ModalidadeDialog
				open={selectedSport !== null}
				onClose={() => setSelectedSport(null)}
				data={selectedData}
			/>

			{/* Image Lightbox */}
			<ImageLightbox
				open={!!lightbox}
				src={lightbox ?? ""}
				alt=""
				onClose={() => setLightbox(null)}
			/>
		</div>
	);
}

interface ModalidadeData {
	title: string;
	badge: string;
	genders: string;
	description: string;
	location: string;
	conquests: readonly string[];
	notes: readonly string[];
}

/* === Card Component === */

interface ModalidadeCardProps {
	index: number;
	modalidade: Modalidade;
	data: ModalidadeData;
	onViewMore: () => void;
	onImageClick: () => void;
}

function ModalidadeCard({
	index,
	modalidade,
	data,
	onViewMore,
	onImageClick,
}: Readonly<ModalidadeCardProps>) {
	return (
		<article className="group relative flex flex-col overflow-hidden border border-outline bg-white transition-colors hover:border-primary">
			{/* Image */}
			<button
				type="button"
				onClick={onImageClick}
				className="relative h-64 w-full cursor-zoom-in overflow-hidden bg-surface-dim"
			>
				<ResponsiveImage
					src={modalidade.image}
					alt={data.title}
					sizes="(min-width: 768px) 50vw, 100vw"
					className="h-full w-full object-cover opacity-70 mix-blend-luminosity transition-all duration-700 group-hover:scale-105 group-hover:opacity-100 group-hover:mix-blend-normal"
				/>
				<div className="absolute left-4 top-4 flex gap-2">
					<span className="bg-primary px-3 py-1 font-mono text-xs font-semibold uppercase tracking-widest text-white">
						{data.badge}
					</span>
					{data.genders && (
						<span className="border border-outline bg-white/80 px-3 py-1 font-mono text-xs font-semibold uppercase tracking-widest text-on-surface backdrop-blur-sm">
							{data.genders}
						</span>
					)}
				</div>
			</button>

			{/* Content */}
			<div className="flex flex-grow flex-col gap-4 p-8">
				<div className="flex items-start justify-between">
					<h2 className="font-display text-3xl uppercase text-on-surface">{data.title}</h2>
					<span className="font-display text-3xl text-surface-dim">
						{String(index).padStart(2, "0")}
					</span>
				</div>

				<p className="text-body-md text-on-surface-variant text-justify">{data.description}</p>

				<div className="mt-auto flex items-center gap-2 border-t border-outline pt-4">
					<span className="material-symbols-outlined text-primary text-[20px]">location_on</span>
					<span className="font-mono text-xs font-semibold uppercase tracking-widest text-on-surface">
						{data.location}
					</span>
				</div>

				<Button
					variant="ghost"
					size="lg"
					onClick={onViewMore}
					className="w-full !bg-surface-dim !text-on-surface hover:!bg-primary hover:!text-white justify-center"
				>
					{t("pages.modalidades.viewMore")}
				</Button>
			</div>
		</article>
	);
}

/* === Dialog Component === */

interface ModalidadeDialogProps {
	open: boolean;
	onClose: () => void;
	data: ModalidadeData | null;
}

function ModalidadeDialog({ open, onClose, data }: Readonly<ModalidadeDialogProps>) {
	if (!data) return null;

	return (
		<Dialog open={open} onClose={onClose} title={data.title} variant="branded" maxWidth="max-w-2xl">
			{/* Body */}
			<div className="max-h-[60vh] space-y-8 overflow-y-auto p-6 md:p-8">
				{/* Conquests */}
				<div>
					<h3 className="flex items-center gap-2 font-mono text-sm font-semibold uppercase tracking-widest text-primary">
						<span className="material-symbols-outlined text-[20px]">emoji_events</span>
						{t("pages.modalidades.dialogConquestsTitle")}
					</h3>
					<ul className="mt-4 space-y-3">
						{data.conquests.map((conquest) => (
							<li
								key={conquest}
								className="flex items-center gap-3 text-body-md text-on-surface-variant"
							>
								<span className="h-2 w-2 shrink-0 bg-primary" />
								{conquest}
							</li>
						))}
					</ul>
				</div>

				{/* Notes */}
				<div>
					<h3 className="flex items-center gap-2 font-mono text-sm font-semibold uppercase tracking-widest text-on-surface">
						<span className="material-symbols-outlined text-[20px]">info</span>
						{t("pages.modalidades.dialogNotesTitle")}
					</h3>
					<ul className="mt-4 space-y-3">
						{data.notes.map((note) => (
							<li
								key={note}
								className="flex items-center gap-3 text-body-md text-on-surface-variant"
							>
								<span className="h-2 w-2 shrink-0 bg-outline" />
								{note}
							</li>
						))}
					</ul>
				</div>
			</div>

			{/* Footer */}
			<div className="border-t border-outline p-6">
				<Button variant="primary" size="lg" onClick={onClose} className="w-full">
					{t("pages.modalidades.dialogClose")}
				</Button>
			</div>
		</Dialog>
	);
}
