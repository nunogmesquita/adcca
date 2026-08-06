import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";

interface CarouselImage {
	readonly src: string;
	readonly alt: string;
}

type OverlayVariant = "dark" | "primary" | "navy";

interface HeroCarouselProps {
	readonly images: CarouselImage[];
	readonly interval?: number;
	readonly overlay?: OverlayVariant;
	readonly children?: React.ReactNode;
}

const overlayClasses: Record<OverlayVariant, string> = {
	dark: "overlay-dark",
	primary: "overlay-primary",
	navy: "overlay-navy",
};

export function HeroCarousel({
	images,
	interval = 5000,
	overlay = "dark",
	children,
}: HeroCarouselProps) {
	const [current, setCurrent] = useState(0);
	const [paused, setPaused] = useState(false);
	const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

	const next = useCallback(() => {
		setCurrent((prev) => (prev + 1) % images.length);
	}, [images.length]);

	useEffect(() => {
		if (paused || images.length <= 1) return;
		timerRef.current = setInterval(next, interval);
		return () => {
			if (timerRef.current) clearInterval(timerRef.current);
		};
	}, [paused, next, interval, images.length]);

	function goTo(index: number) {
		setCurrent(index);
	}

	return (
		<section
			className="section-angle-bottom relative overflow-hidden bg-navy"
			onMouseEnter={() => setPaused(true)}
			onMouseLeave={() => setPaused(false)}
			onFocus={() => setPaused(true)}
			onBlur={() => setPaused(false)}
			aria-roledescription="carousel"
			aria-label="Imagens do clube"
		>
			{/* Images */}
			<div className="absolute inset-0" aria-live="polite">
				{images.map((img, i) => (
					<img
						key={img.src}
						src={img.src}
						alt={img.alt}
						aria-hidden={i !== current}
						className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
							i === current ? "opacity-100" : "opacity-0"
						}`}
					/>
				))}
			</div>

			{/* Overlay */}
			<div className={`absolute inset-0 ${overlayClasses[overlay]}`} />

			{/* Content */}
			<div className="container relative z-10 py-28 text-center md:py-36">
				{children}
			</div>

			{/* Navigation dots */}
			{images.length > 1 && (
				<div className="absolute bottom-8 left-1/2 z-10 flex -translate-x-1/2 gap-2">
					{images.map((img, i) => (
						<button
							key={img.src}
							type="button"
							onClick={() => goTo(i)}
							aria-label={`Ir para imagem ${i + 1}`}
							className={`h-2.5 w-2.5 rounded-full border-2 border-white/60 transition ${
								i === current ? "bg-white" : "bg-white/30"
							}`}
						/>
					))}
				</div>
			)}
		</section>
	);
}
