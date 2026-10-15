import { useEffect, useId, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { ButtonLink, Crest } from "@/components/ui";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { t } from "@/i18n";
import { isNavGroup, mainNavigation, type NavGroup, type NavItem } from "./navigation";

export function Header() {
	const [menuOpen, setMenuOpen] = useState(false);
	const { pathname } = useLocation();
	const { season } = useActiveSeason();
	const navigation = mainNavigation(season ?? "");
	const enrollLabel = t("navigation.enrollCta", { season: season ?? "" }).trim();
	const overlayRef = useRef<HTMLDivElement>(null);

	// Close on route change
	// biome-ignore lint/correctness/useExhaustiveDependencies: close menu on route change
	useEffect(() => {
		setMenuOpen(false);
	}, [pathname]);

	// Escape key close + focus trap
	useEffect(() => {
		if (!menuOpen) return;
		document.body.style.overflow = "hidden";

		function onKeyDown(e: KeyboardEvent) {
			if (e.key === "Escape") setMenuOpen(false);
			if (e.key === "Tab" && overlayRef.current) {
				const focusable = overlayRef.current.querySelectorAll<HTMLElement>(
					'a, button, [tabindex]:not([tabindex="-1"])',
				);
				if (focusable.length === 0) return;
				const first = focusable[0];
				const last = focusable[focusable.length - 1];
				if (e.shiftKey && document.activeElement === first) {
					e.preventDefault();
					last?.focus();
				} else if (!e.shiftKey && document.activeElement === last) {
					e.preventDefault();
					first?.focus();
				}
			}
		}

		document.addEventListener("keydown", onKeyDown);
		return () => {
			document.body.style.overflow = "";
			document.removeEventListener("keydown", onKeyDown);
		};
	}, [menuOpen]);

	return (
		<>
			<header className="fixed top-0 z-50 w-full border-b border-outline bg-surface/90 backdrop-blur-md">
				<div className="mx-auto flex h-20 items-center justify-between gap-4 px-4 lg:px-8">
					<Link to="/" className="flex shrink-0 items-center" aria-label={t("navigation.home")}>
						<Crest />
					</Link>

					{/* Desktop nav */}
					<nav className="hidden items-center gap-5 lg:flex xl:gap-8">
						{navigation.map((entry) =>
							isNavGroup(entry) ? (
								<DesktopDropdown key={entry.label} group={entry} pathname={pathname} />
							) : (
								<DesktopNavItem key={entry.to} item={entry} />
							),
						)}
					</nav>

					<div className="flex items-center gap-2">
						<ButtonLink to="/login" className="whitespace-nowrap">
							<span className="material-symbols-outlined text-[20px]" aria-hidden="true">
								person
							</span>
							<span className="lg:max-xl:sr-only">{t("navigation.login")}</span>
						</ButtonLink>

						{/* Mobile hamburger */}
						<button
							type="button"
							className="flex h-11 w-11 items-center justify-center text-on-surface lg:hidden"
							onClick={() => setMenuOpen(true)}
							aria-label={t("navigation.openMenu")}
							aria-expanded={menuOpen}
						>
							<span className="material-symbols-outlined text-[24px]" aria-hidden="true">
								menu
							</span>
						</button>
					</div>
				</div>
			</header>

			{/* Mobile full-screen overlay — outside header to avoid backdrop-filter stacking context */}
			<div
				ref={overlayRef}
				className={`fixed inset-0 z-[100] flex flex-col overflow-y-auto bg-navy transition-[transform,opacity] duration-300 motion-reduce:transition-none lg:hidden ${
					menuOpen ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-4 opacity-0"
				}`}
				inert={!menuOpen}
			>
				<div className="flex items-center justify-between px-4 py-4">
					<Link to="/" className="flex items-center" aria-label={t("navigation.home")}>
						<Crest className="h-11 w-auto" />
					</Link>
					<button
						type="button"
						onClick={() => setMenuOpen(false)}
						className="flex h-11 w-11 items-center justify-center text-white"
						aria-label={t("navigation.closeMenu")}
					>
						<span className="material-symbols-outlined text-[24px]" aria-hidden="true">
							close
						</span>
					</button>
				</div>

				<nav className="flex flex-1 flex-col gap-1 px-4 pb-8">
					{navigation.map((entry) =>
						isNavGroup(entry) ? (
							<div key={entry.label} className="py-3">
								<span className="text-label mb-1 block px-3 text-secondary">{entry.label}</span>
								<div className="flex flex-col">
									{entry.items.map((item) => (
										<MobileNavItem key={item.to} item={item} />
									))}
								</div>
							</div>
						) : (
							<MobileNavItem key={entry.to} item={entry} />
						),
					)}

					<ButtonLink to="/inscricoes" variant="secondary" size="lg" className="mt-4 w-full">
						{enrollLabel}
					</ButtonLink>
				</nav>
			</div>
		</>
	);
}

/* === Desktop components === */

const DESKTOP_LINK =
	"text-label relative flex min-h-11 items-center whitespace-nowrap px-1 transition hover:text-on-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

function DesktopNavItem({ item }: Readonly<{ item: NavItem }>) {
	return (
		<NavLink
			to={item.to}
			end={item.end}
			className={({ isActive }) =>
				`${DESKTOP_LINK} ${isActive ? "text-primary after:absolute after:inset-x-1 after:bottom-1.5 after:h-0.5 after:bg-primary" : "text-on-surface-variant"}`
			}
		>
			{item.label}
		</NavLink>
	);
}

/** Dropdown that opens on hover, click or keyboard, and closes on Escape or when focus leaves. */
function DesktopDropdown({ group, pathname }: Readonly<{ group: NavGroup; pathname: string }>) {
	const [open, setOpen] = useState(false);
	const menuId = useId();
	const containerRef = useRef<HTMLDivElement>(null);
	const triggerRef = useRef<HTMLButtonElement>(null);
	const active = group.items.some((item) =>
		item.end ? pathname === item.to : pathname.startsWith(item.to),
	);

	// biome-ignore lint/correctness/useExhaustiveDependencies: close on route change
	useEffect(() => {
		setOpen(false);
	}, [pathname]);

	useEffect(() => {
		if (!open) return;
		function onPointerDown(e: PointerEvent) {
			if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
		}
		document.addEventListener("pointerdown", onPointerDown);
		return () => document.removeEventListener("pointerdown", onPointerDown);
	}, [open]);

	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: hover is a convenience; the button is the control
		<div
			ref={containerRef}
			className="relative"
			onMouseEnter={() => setOpen(true)}
			onMouseLeave={() => setOpen(false)}
			onKeyDown={(e) => {
				if (e.key === "Escape" && open) {
					setOpen(false);
					triggerRef.current?.focus();
				}
			}}
			onBlur={(e) => {
				if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
			}}
		>
			<button
				ref={triggerRef}
				type="button"
				aria-expanded={open}
				aria-controls={menuId}
				onClick={() => setOpen((v) => !v)}
				className={`${DESKTOP_LINK} cursor-pointer gap-1 ${active ? "text-primary" : "text-on-surface-variant"}`}
			>
				{group.label}
				<span
					className={`material-symbols-outlined text-[18px] transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
					aria-hidden="true"
				>
					expand_more
				</span>
			</button>
			<ul
				id={menuId}
				hidden={!open}
				className="absolute left-0 top-full z-50 min-w-56 border border-outline bg-surface p-2 shadow-lg"
			>
				{group.items.map((item) => (
					<li key={item.to}>
						<NavLink
							to={item.to}
							end={item.end}
							className={({ isActive }) =>
								`text-body-sm flex min-h-11 items-center px-3 font-semibold transition hover:bg-surface-dim focus-visible:outline-2 focus-visible:outline-primary ${
									isActive ? "text-primary" : "text-on-surface"
								}`
							}
						>
							{item.label}
						</NavLink>
					</li>
				))}
			</ul>
		</div>
	);
}

/* === Mobile components === */

function MobileNavItem({ item }: Readonly<{ item: NavItem }>) {
	return (
		<NavLink
			to={item.to}
			end={item.end}
			className={({ isActive }) =>
				`flex min-h-11 items-center px-3 text-base font-semibold transition ${
					isActive
						? "border-l-2 border-secondary bg-white/10 text-secondary"
						: "text-white/90 hover:bg-white/5 hover:text-white"
				}`
			}
		>
			{item.label}
		</NavLink>
	);
}
