import { Link } from "react-router";
import { SectionDivider } from "@/components/ui";
import { t } from "@/i18n";

export function Footer() {
	return (
		<footer className="mt-16">
			<SectionDivider topColor="white" bottomColor="navy" direction="right" />
			<div className="bg-navy">
				<div className="container grid grid-cols-1 gap-8 py-10 md:grid-cols-3">
					{/* Logo + tagline */}
					<div className="flex flex-col items-center md:items-start">
						<img
							src="/images/logo-adcca.png"
							alt="ADCCA"
							className="h-12 w-auto brightness-0 invert"
						/>
						<p className="mt-3 text-center text-xs text-white/60 md:text-left">
							Associação Desportiva do Colégio das Caldinhas
						</p>
					</div>

					{/* Quick links */}
					<div className="flex flex-col items-center gap-2 md:items-start">
						<span className="mb-1 text-xs font-bold uppercase tracking-widest text-white/40">
							Links
						</span>
						<FooterLink to="/" label={t("navigation.home")} />
						<FooterLink to="/quem-somos" label={t("navigation.about")} />
						<FooterLink to="/horarios" label={t("navigation.schedules")} />
						<FooterLink to="/inscricoes" label={t("navigation.enrollments")} />
						<FooterLink to="/contactos" label={t("navigation.contacts")} />
					</div>

					{/* Social */}
					<div className="flex flex-col items-center gap-3 md:items-start">
						<span className="mb-1 text-xs font-bold uppercase tracking-widest text-white/40">
							Redes Sociais
						</span>
						<div className="flex gap-4">
							<SocialIcon href="https://www.facebook.com/ADCCA" label="Facebook">
								<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
							</SocialIcon>
							<SocialIcon href="https://www.instagram.com/adcca_oficial/" label="Instagram">
								<rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
								<path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
								<line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
							</SocialIcon>
							<SocialIcon
								href="https://www.youtube.com/channel/UC06sguMNY6tsRohMdsuBLCQ"
								label="YouTube"
							>
								<path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19.1c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
								<polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" />
							</SocialIcon>
						</div>
					</div>
				</div>

				{/* Copyright bar */}
				<div className="border-t border-white/10 py-4">
					<div className="container text-center text-xs text-white/40">
						© {new Date().getFullYear()} ADCCA. Todos os direitos reservados.
					</div>
				</div>
			</div>
		</footer>
	);
}

function FooterLink({ to, label }: Readonly<{ to: string; label: string }>) {
	return (
		<Link to={to} className="text-sm text-white/70 transition hover:text-secondary">
			{label}
		</Link>
	);
}

function SocialIcon({
	href,
	label,
	children,
}: Readonly<{ href: string; label: string; children: React.ReactNode }>) {
	return (
		<a
			href={href}
			target="_blank"
			rel="noopener noreferrer"
			aria-label={label}
			className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-secondary hover:text-white"
		>
			<span className="sr-only">{label}</span>
			<svg
				width="18"
				height="18"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
				strokeLinejoin="round"
				aria-hidden="true"
			>
				{children}
			</svg>
		</a>
	);
}
