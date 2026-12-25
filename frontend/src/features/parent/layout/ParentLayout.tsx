import { Navigate, Outlet, useNavigate } from "react-router";
import { fetchPortalCampOptions } from "@/api/parentPortal";
import { clearParentVerificationToken, getParentVerificationToken } from "@/api/parentVerification";
import { type PanelNavItem, PanelShell } from "@/components/layout/PanelShell";
import { ICONS, LoadError, LoadingState } from "@/components/ui";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { WhatsNewButton } from "@/features/whats-new/WhatsNewButton";
import { WhatsNewCard } from "@/features/whats-new/WhatsNewCard";
import { WhatsNewProvider } from "@/features/whats-new/WhatsNewContext";
import { PORTAL_HOME } from "@/features/whats-new/whatsNew";
import { t } from "@/i18n";
import { shortName } from "@/utils/shortName";
import { buysForFamily } from "../guardianRole";
import { usePortalData } from "../hooks/usePortalData";
import { ParentPortalProvider, useParentPortal } from "./ParentPortalContext";
import { ParentSessionGuard } from "./ParentSessionGuard";

export const PARENT_BASE = "/encarregado";
export const PARENT_LOGIN = "/login?perfil=encarregado";

const home: PanelNavItem = {
	to: PARENT_BASE,
	end: true,
	label: t("common.panel.home"),
	icon: ICONS.home,
};
const children: PanelNavItem = {
	to: `${PARENT_BASE}/filhos`,
	label: t("parent.layout.children"),
	icon: ICONS.athlete,
};
const payments: PanelNavItem = {
	to: `${PARENT_BASE}/pagamentos`,
	label: t("parent.layout.payments"),
	icon: ICONS.invoices,
};
const agenda: PanelNavItem = {
	to: `${PARENT_BASE}/agenda`,
	label: t("parent.layout.agenda"),
	icon: ICONS.calendar,
};

const equipment: PanelNavItem = {
	to: `${PARENT_BASE}/equipamentos`,
	label: t("parent.layout.equipment"),
	icon: "apparel",
};
const gallery: PanelNavItem = {
	to: `${PARENT_BASE}/galeria`,
	label: t("parent.layout.gallery"),
	icon: "photo_library",
};
const camps: PanelNavItem = {
	to: `${PARENT_BASE}/ferias-e-colonias`,
	label: t("parent.layout.camps"),
	icon: "beach_access",
};

/** The parent portal's frame: the admin panel's shell, a phone tab bar and the parent's session. */
export function ParentLayout() {
	if (!getParentVerificationToken()) return <Navigate to={PARENT_LOGIN} replace />;
	return (
		<ThemeProvider>
			<ParentPortalProvider
				loading={<LoadingState />}
				error={(retry) => (
					<LoadError className="m-6" message={t("parent.common.loadError")} onRetry={retry} />
				)}
			>
				<ParentShell />
			</ParentPortalProvider>
		</ThemeProvider>
	);
}

function ParentShell() {
	const { me } = useParentPortal();
	const navigate = useNavigate();
	// Férias e Colónias is there while the family can sign up for an edition or has bookings to see.
	const campOptions = usePortalData(fetchPortalCampOptions, []);
	const showCamps =
		campOptions.status === "ready" &&
		(campOptions.data.feriasDesportivas ||
			campOptions.data.colonias ||
			campOptions.data.hasBookings);
	return (
		<WhatsNewProvider
			reader={{
				portal: "PARENT",
				mainGuardian: buysForFamily(me),
				closedPages: showCamps ? [] : [camps.to],
			}}
		>
			<PanelShell
				orgName={t("common.panel.orgName")}
				roleLabel={t("parent.layout.roleLabel")}
				userName={shortName(me.name)}
				nav={
					showCamps
						? [home, children, payments, agenda, gallery, equipment, camps]
						: [home, children, payments, agenda, gallery, equipment]
				}
				tabs={[home, children, payments, agenda]}
				// Gallery, equipment, camps and the family's data sit behind Mais on a phone.
				moreTab={{ label: t("common.panel.more") }}
				footerLinks={[{ to: `${PARENT_BASE}/dados`, label: t("common.panel.profile") }]}
				onLogout={() => {
					clearParentVerificationToken();
					navigate(PARENT_LOGIN, { replace: true });
				}}
				logoutLabel={t("common.panel.logout")}
				topBarActions={<WhatsNewButton />}
			>
				<ParentSessionGuard />
				<Outlet />
			</PanelShell>
			<WhatsNewCard home={PORTAL_HOME.PARENT} />
		</WhatsNewProvider>
	);
}
