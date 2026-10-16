import { Navigate, Route, Routes } from "react-router";
import { ActivitiesPage } from "@/features/admin/activities/ActivitiesPage";
import { ActivityDetailPage } from "@/features/admin/activities/ActivityDetailPage";
import { AthleteDetailPage } from "@/features/admin/athletes/AthleteDetailPage";
import { AthletesPage } from "@/features/admin/athletes/AthletesPage";
import { ParentDetailPage } from "@/features/admin/parents/ParentDetailPage";
import { ParentsPage } from "@/features/admin/parents/ParentsPage";
import { AdminSchedulesPage } from "@/features/admin/schedules/SchedulesPage";
import { CoachDashboard } from "@/features/coach/layout/CoachDashboard";
import { CoachLayout } from "@/features/coach/layout/CoachLayout";
import { CoachProfilePage } from "@/features/coach/profile/CoachProfilePage";
import { ProfileGate } from "@/features/coach/profile/ProfileGate";
import { WelcomePage } from "@/features/coach/profile/WelcomePage";
import { MinhasEquipasPage } from "@/features/coach/teams/MinhasEquipasPage";
import { PlaceholderPage } from "@/features/coach/teams/PlaceholderPage";
import { PlantelPage } from "@/features/coach/teams/PlantelPage";
import { TeamDetailLayout } from "@/features/coach/teams/TeamDetailLayout";
import { t } from "@/i18n";

/** The coach panel under /treinador, loaded on demand (see App). */
export function CoachApp() {
	return (
		<Routes>
			<Route element={<CoachLayout />}>
				{/* The gate sends a coach with an unfinished profile to the welcome steps first. */}
				<Route element={<ProfileGate />}>
					<Route index element={<CoachDashboard />} />
					<Route path="atletas" element={<AthletesPage />} />
					<Route path="atletas/:id" element={<AthleteDetailPage />} />
					<Route path="encarregados-educacao" element={<ParentsPage />} />
					<Route path="encarregados-educacao/:id" element={<ParentDetailPage />} />
					<Route path="atividades" element={<ActivitiesPage />} />
					<Route path="atividades/:id" element={<ActivityDetailPage />} />
					<Route path="equipas" element={<MinhasEquipasPage />} />
					<Route path="equipas/:teamId" element={<TeamDetailLayout />}>
						<Route index element={<Navigate to="plantel" replace />} />
						<Route path="plantel" element={<PlantelPage />} />
						<Route
							path="macrociclo"
							element={<PlaceholderPage title={t("coach.team.macrociclo")} />}
						/>
						<Route
							path="mesociclo"
							element={<PlaceholderPage title={t("coach.team.mesociclo")} />}
						/>
						<Route
							path="microciclo"
							element={<PlaceholderPage title={t("coach.team.microciclo")} />}
						/>
						<Route
							path="treinos"
							element={<PlaceholderPage title={t("coach.team.treinosLong")} />}
						/>
						<Route path="jogos" element={<PlaceholderPage title={t("coach.team.jogosLong")} />} />
					</Route>
					<Route path="horarios" element={<AdminSchedulesPage />} />
					<Route path="perfil" element={<CoachProfilePage />} />
					<Route path="boas-vindas" element={<WelcomePage />} />
				</Route>
			</Route>
		</Routes>
	);
}
