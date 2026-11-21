import { useEffect } from "react";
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
import { registerOfflineApp } from "@/features/coach/live/offlineApp";
import { PhysicalReportPage } from "@/features/coach/physical/PhysicalReportPage";
import { GamePlanPage } from "@/features/coach/playbook/GamePlanPage";
import { MoveEditorPage } from "@/features/coach/playbook/MoveEditorPage";
import { MovesLibraryPage } from "@/features/coach/playbook/MovesLibraryPage";
import { PlaybookPage } from "@/features/coach/playbook/PlaybookPage";
import { CoachProfilePage } from "@/features/coach/profile/CoachProfilePage";
import { ProfileGate } from "@/features/coach/profile/ProfileGate";
import { WelcomePage } from "@/features/coach/profile/WelcomePage";
import { ReferencialPage } from "@/features/coach/referencial/ReferencialPage";
import { CoachResourcesPage } from "@/features/coach/resources/CoachResourcesPage";
import { AssessmentPage } from "@/features/coach/teams/AssessmentPage";
import { AttendancePage } from "@/features/coach/teams/AttendancePage";
import { ExerciseLibraryPage } from "@/features/coach/teams/ExerciseLibraryPage";
import { FunctionsPage } from "@/features/coach/teams/FunctionsPage";
import { GameCallUpPage } from "@/features/coach/teams/GameCallUpPage";
import { GameEffortPage } from "@/features/coach/teams/GameEffortPage";
import { GameFunctionsPage } from "@/features/coach/teams/GameFunctionsPage";
import { GameLayout } from "@/features/coach/teams/GameLayout";
import { GameStatsPage } from "@/features/coach/teams/GameStatsPage";
import { GamesPage } from "@/features/coach/teams/GamesPage";
import { GameWarmupPage } from "@/features/coach/teams/GameWarmupPage";
import { LiveGamePage } from "@/features/coach/teams/LiveGamePage";
import { MinhasEquipasPage } from "@/features/coach/teams/MinhasEquipasPage";
import { PhysicalPage } from "@/features/coach/teams/PhysicalPage";
import { PlansIndex, PlansLayout } from "@/features/coach/teams/PlansLayout";
import { PlantelPage } from "@/features/coach/teams/PlantelPage";
import { MacrocicloPage, MesocicloPage, MicrocicloPage } from "@/features/coach/teams/PlanViews";
import { SeasonStatsPage } from "@/features/coach/teams/SeasonStatsPage";
import { StaffPage } from "@/features/coach/teams/StaffPage";
import { TeamDetailLayout } from "@/features/coach/teams/TeamDetailLayout";
import {
	FeatureGate,
	FullCoachGate,
	TeamHomeRedirect,
} from "@/features/coach/teams/TeamFeatureGate";
import { TrainingPlanPage } from "@/features/coach/teams/TrainingPlanPage";
import { TrainingUnitsPage } from "@/features/coach/teams/TrainingUnitsPage";
import { VideoCodingPage } from "@/features/coach/teams/VideoCodingPage";
import { WarmupPage } from "@/features/coach/teams/WarmupPage";
import { CoachAlbumPage, CoachGalleryPage } from "@/features/gallery/TeamGalleryRoutes";
import { ClubsManager } from "@/features/games/components/ClubsManager";

/** The coach panel under /treinador, loaded on demand (see App). */
export function CoachApp() {
	useEffect(registerOfflineApp, []);

	return (
		<Routes>
			<Route element={<CoachLayout />}>
				{/* The gate sends a coach with an unfinished profile to the welcome steps first. */}
				<Route element={<ProfileGate />}>
					<Route index element={<CoachDashboard />} />
					<Route path="atletas" element={<AthletesPage />} />
					<Route path="atletas/:id" element={<AthleteDetailPage />} />
					<Route path="atletas/:id/fisico" element={<PhysicalReportPage />} />
					<Route path="encarregados-educacao" element={<ParentsPage />} />
					<Route path="encarregados-educacao/:id" element={<ParentDetailPage />} />
					<Route path="atividades" element={<ActivitiesPage />} />
					<Route path="atividades/:id" element={<ActivityDetailPage />} />
					<Route path="equipas" element={<MinhasEquipasPage />} />
					<Route path="equipas/:teamId" element={<TeamDetailLayout />}>
						<Route index element={<TeamHomeRedirect />} />
						<Route path="planos" element={<PlansLayout />}>
							<Route index element={<PlansIndex />} />
							<Route path="macrociclo" element={<MacrocicloPage />} />
							<Route path="mesociclo" element={<MesocicloPage />} />
							<Route path="microciclo" element={<MicrocicloPage />} />
						</Route>
						{/* The calendar and the plan were two tabs; their old addresses open Planos. */}
						<Route path="calendario" element={<Navigate to="../planos" replace />} />
						<Route path="plano" element={<Navigate to="../planos" replace />} />
						<Route path="presencas/:eventId" element={<AttendancePage />} />
						<Route path="plantel" element={<PlantelPage />} />
						<Route path="galeria" element={<CoachGalleryPage />} />
						<Route path="galeria/:albumId" element={<CoachAlbumPage />} />
						{/* The rest depends on the team's features; a team without one lands on its plans. */}
						<Route element={<FeatureGate need={(f) => f.full} />}>
							<Route path="ut" element={<TrainingUnitsPage />} />
							<Route path="treinos/:eventId" element={<TrainingPlanPage />} />
							<Route path="equipa-tecnica" element={<StaffPage />} />
							<Route path="funcoes" element={<FunctionsPage />} />
						</Route>
						<Route element={<FeatureGate need={(f) => f.games} />}>
							<Route path="jogos" element={<GamesPage />} />
							<Route path="estatisticas" element={<SeasonStatsPage />} />
							<Route path="jogos/:eventId" element={<GameLayout />}>
								<Route index element={<Navigate to="convocatoria" replace />} />
								<Route path="convocatoria" element={<GameCallUpPage />} />
								<Route path="funcoes" element={<GameFunctionsPage />} />
								<Route element={<FeatureGate need={(f) => f.warmup} inGame />}>
									<Route path="aquecimento" element={<GameWarmupPage />} />
								</Route>
								<Route element={<FeatureGate need={(f) => f.playbook} inGame />}>
									<Route path="plano-de-jogo" element={<GamePlanPage />} />
								</Route>
								<Route element={<FeatureGate need={(f) => f.liveGame} inGame />}>
									<Route path="ao-vivo" element={<LiveGamePage />} />
									<Route path="estatisticas" element={<GameStatsPage />} />
								</Route>
								<Route element={<FeatureGate need={(f) => !f.liveGame} inGame />}>
									<Route path="esforco" element={<GameEffortPage />} />
								</Route>
								<Route element={<FeatureGate need={(f) => f.video} inGame />}>
									<Route path="video" element={<VideoCodingPage />} />
								</Route>
							</Route>
						</Route>
						<Route element={<FeatureGate need={(f) => f.physical} />}>
							<Route path="fisico" element={<PhysicalPage />} />
							<Route path="fisico/avaliacoes/:assessmentId" element={<AssessmentPage />} />
						</Route>
						<Route element={<FeatureGate need={(f) => f.warmup} />}>
							<Route path="aquecimento" element={<WarmupPage />} />
						</Route>
						<Route element={<FeatureGate need={(f) => f.playbook} />}>
							<Route path="caderno" element={<PlaybookPage />} />
						</Route>
					</Route>
					<Route path="clubes" element={<ClubsManager />} />
					<Route element={<FullCoachGate />}>
						<Route path="biblioteca" element={<ExerciseLibraryPage />} />
						<Route path="biblioteca/referencial" element={<ReferencialPage />} />
						<Route path="biblioteca/jogadas" element={<MovesLibraryPage />} />
						<Route path="biblioteca/jogadas/:moveId" element={<MoveEditorPage />} />
						<Route path="documentacao" element={<CoachResourcesPage />} />
					</Route>
					<Route path="horarios" element={<AdminSchedulesPage />} />
					<Route path="perfil" element={<CoachProfilePage />} />
					<Route path="boas-vindas" element={<WelcomePage />} />
				</Route>
			</Route>
		</Routes>
	);
}
