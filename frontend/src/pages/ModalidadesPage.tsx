import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useState } from "react";
import { Link } from "react-router";
import { PageHero } from "@/components/ui";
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

	const selectedData: ModalidadeData | null = selectedSport
		? pt.pages.modalidades[selectedSport]
		: null;

	return (
		<div>
			{/* Hero Section */}
			<PageHero
				image="/images/adcca/adcca9.jpg"
				label={t("pages.modalidades.heroLabel")}
				title={`${t("pages.modalidades.heroTitle")} ${t("pages.modalidades.heroTitleSuffix")}`}
				subtitle={pt.pages.modalidades.heroDescription.join(" ")}
				height="tall"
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
			<section className="bg-primary py-16">
				<div className="container">
					<div className="flex flex-col items-center gap-6 text-center md:flex-row md:justify-between md:text-left">
						<div>
							<h2 className="font-display text-2xl uppercase text-white md:text-3xl">
								{t("pages.modalidades.ctaTitle")}
							</h2>
							<p className="text-body-md mt-2 text-white/80">
								{t("pages.modalidades.ctaDescription")}
							</p>
						</div>
						<div className="flex flex-wrap gap-4">
							<Link
								to="/horarios"
								className="inline-flex items-center gap-2 border border-white/40 px-8 py-4 font-mono text-xs font-semibold uppercase tracking-widest text-white transition hover:bg-white/10"
							>
								{t("pages.modalidades.ctaSchedules")}
							</Link>
							<Link
								to="/inscricoes"
								className="inline-flex items-center gap-2 bg-navy px-8 py-4 font-mono text-xs font-semibold uppercase tracking-widest text-white transition hover:bg-navy/80"
							>
								{t("pages.modalidades.ctaEnroll")}
								<span className="material-symbols-outlined text-[16px]">arrow_forward</span>
							</Link>
						</div>
					</div>
				</div>
			</section>

			{/* Detail Dialog */}
			<ModalidadeDialog
				open={selectedSport !== null}
				onClose={() => setSelectedSport(null)}
				data={selectedData}
			/>

			{/* Image Lightbox */}
			{lightbox && <Lightbox src={lightbox} onClose={() => setLightbox(null)} />}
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
				<img
					src={modalidade.image}
					alt={data.title}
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

				<p className="text-body-md text-on-surface-variant">{data.description}</p>

				<div className="mt-auto flex items-center gap-2 border-t border-outline pt-4">
					<span className="material-symbols-outlined text-primary text-[20px]">location_on</span>
					<span className="font-mono text-xs font-semibold uppercase tracking-widest text-on-surface">
						{data.location}
					</span>
				</div>

				<button
					type="button"
					onClick={onViewMore}
					className="inline-flex cursor-pointer items-center justify-between bg-surface-dim px-6 py-4 font-mono text-xs font-semibold uppercase tracking-widest text-on-surface transition-colors hover:bg-primary hover:text-white"
				>
					{t("pages.modalidades.viewMore")}
					<span className="material-symbols-outlined transition-transform group-hover:translate-x-2">
						arrow_forward
					</span>
				</button>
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
		<DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
			<DialogPrimitive.Portal>
				<DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
				<DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-hidden border border-outline bg-white p-0 shadow-xl">
					{/* Header */}
					<div className="flex items-center justify-between border-b border-outline bg-navy p-6">
						<DialogPrimitive.Title className="font-display text-2xl uppercase text-white">
							{data.title}
						</DialogPrimitive.Title>
						<DialogPrimitive.Close className="flex h-10 w-10 cursor-pointer items-center justify-center text-white transition hover:text-secondary">
							<span className="material-symbols-outlined">close</span>
						</DialogPrimitive.Close>
					</div>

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
						<button
							type="button"
							onClick={onClose}
							className="w-full cursor-pointer bg-navy px-6 py-4 font-mono text-xs font-semibold uppercase tracking-widest text-white transition hover:bg-primary"
						>
							{t("pages.modalidades.dialogClose")}
						</button>
					</div>
				</DialogPrimitive.Content>
			</DialogPrimitive.Portal>
		</DialogPrimitive.Root>
	);
}

/* === Lightbox Component === */

function Lightbox({ src, onClose }: Readonly<{ src: string; onClose: () => void }>) {
	return (
		<button
			type="button"
			aria-label="Close"
			className="fixed inset-0 z-50 flex items-center justify-center bg-black/80"
			onClick={onClose}
		>
			<button
				type="button"
				aria-label="Image"
				className="cursor-default"
				onClick={(e) => e.stopPropagation()}
			>
				<img src={src} alt="" className="max-h-[90vh] max-w-[90vw] object-contain shadow-2xl" />
			</button>
		</button>
	);
}
