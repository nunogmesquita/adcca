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
import { ExercisePage } from "@/features/coach/library/ExercisePage";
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
import { GameCallUpPage } from "@/features/coach/teams/GameCallUpPage";
import { GameLayout } from "@/features/coach/teams/GameLayout";
import { GameStatsPage } from "@/features/coach/teams/GameStatsPage";
import { GamesPage } from "@/features/coach/teams/GamesPage";
import { GameVideoPage } from "@/features/coach/teams/GameVideoPage";
import { LiveGamePage } from "@/features/coach/teams/LiveGamePage";
import { MinhasEquipasPage } from "@/features/coach/teams/MinhasEquipasPage";
import { PlansIndex, PlansLayout } from "@/features/coach/teams/PlansLayout";
import { PlantelPage } from "@/features/coach/teams/PlantelPage";
import { MacrocicloPage, MesocicloPage, MicrocicloPage } from "@/features/coach/teams/PlanViews";
import { PresencesPage } from "@/features/coach/teams/PresencesPage";
import { SeasonStatsPage } from "@/features/coach/teams/SeasonStatsPage";
import { StaffPage } from "@/features/coach/teams/StaffPage";
import { TeamDetailLayout } from "@/features/coach/teams/TeamDetailLayout";
import {
	ByTeamKind,
	FeatureGate,
	FullCoachGate,
	TeamHomeRedirect,
} from "@/features/coach/teams/TeamFeatureGate";
import { TrainingPlanPage } from "@/features/coach/teams/TrainingPlanPage";
import { PlansToTrainings, TrainingsLayout } from "@/features/coach/teams/TrainingsLayout";
import { TrainingUnitsPage } from "@/features/coach/teams/TrainingUnitsPage";
import {
	TrainingsMonthPage,
	TrainingsWeekPage,
	TrainingsYearPage,
} from "@/features/coach/teams/TrainingViews";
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
						<Route
							path="planos"
							element={<ByTeamKind full={<PlansLayout />} simple={<PlansToTrainings />} />}
						>
							<Route index element={<PlansIndex />} />
							<Route path="macrociclo" element={<MacrocicloPage />} />
							<Route path="mesociclo" element={<MesocicloPage />} />
							<Route path="microciclo" element={<MicrocicloPage />} />
						</Route>
						{/* The calendar and the plan were two tabs; their old addresses open Planos. */}
						<Route path="calendario" element={<Navigate to="../planos" replace />} />
						<Route path="plano" element={<Navigate to="../planos" replace />} />
						{/* Futsal and Voleibol open a sheet from its UT; the other sports have it as a tab. */}
						<Route
							path="presencas/:eventId?"
							element={<ByTeamKind full={<AttendancePage />} simple={<PresencesPage />} />}
						/>
						<Route
							path="plantel"
							element={
								<ByTeamKind
									full={<PlantelPage />}
									simple={<Navigate to="../presencas" replace />}
								/>
							}
						/>
						<Route path="galeria" element={<CoachGalleryPage />} />
						<Route path="galeria/:albumId" element={<CoachAlbumPage />} />
						{/* Treinos, where the sports without the whole portal have their calendar. */}
						<Route element={<FeatureGate need={(f) => !f.full} />}>
							<Route path="treinos" element={<TrainingsLayout />}>
								<Route index element={<Navigate to="mes" replace />} />
								<Route path="semana" element={<TrainingsWeekPage />} />
								<Route path="mes" element={<TrainingsMonthPage />} />
								<Route path="ano" element={<TrainingsYearPage />} />
							</Route>
						</Route>
						{/* The rest depends on the team's features; a team without one lands on its first tab. */}
						<Route element={<FeatureGate need={(f) => f.full} />}>
							<Route path="ut" element={<TrainingUnitsPage />} />
							<Route path="treinos/:eventId" element={<TrainingPlanPage />} />
							<Route path="equipa-tecnica" element={<StaffPage />} />
							{/* Funções is part of Equipa técnica now; its old address opens it. */}
							<Route path="funcoes" element={<Navigate to="../equipa-tecnica" replace />} />
						</Route>
						<Route element={<FeatureGate need={(f) => f.games} />}>
							<Route path="jogos" element={<GamesPage />} />
							<Route path="estatisticas" element={<SeasonStatsPage />} />
							<Route path="jogos/:eventId" element={<GameLayout />}>
								<Route index element={<Navigate to="convocatoria" replace />} />
								<Route path="convocatoria" element={<GameCallUpPage />} />
								{/* Funções and Aquecimento are the team's, not one game's: old links open the call-up. */}
								<Route path="funcoes" element={<Navigate to="../convocatoria" replace />} />
								<Route path="aquecimento" element={<Navigate to="../convocatoria" replace />} />
								<Route element={<FeatureGate need={(f) => f.playbook} inGame />}>
									<Route path="plano-de-jogo" element={<GamePlanPage />} />
								</Route>
								<Route element={<FeatureGate need={(f) => f.liveGame} inGame />}>
									<Route path="ao-vivo" element={<LiveGamePage />} />
									<Route path="estatisticas" element={<GameStatsPage />} />
								</Route>
								<Route element={<FeatureGate need={(f) => !f.liveGame} inGame />}></Route>
								<Route element={<FeatureGate need={(f) => f.video} inGame />}>
									<Route path="video" element={<GameVideoPage />} />
								</Route>
							</Route>
						</Route>
						<Route element={<FeatureGate need={(f) => f.physical} />}>
							{/* Físico is part of Plantel now; its old address opens it. */}
							<Route path="fisico" element={<Navigate to="../plantel" replace />} />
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
						<Route path="biblioteca/exercicios/:exerciseId" element={<ExercisePage />} />
						<Route path="biblioteca/referencial" element={<ReferencialPage />} />
						<Route path="biblioteca/jogadas" element={<MovesLibraryPage />} />
						<Route path="biblioteca/jogadas/:moveId" element={<MoveEditorPage />} />
						<Route path="documentacao" element={<CoachResourcesPage />} />
					</Route>
					<Route path="horarios" element={<AdminSchedulesPage initialLocations={[]} />} />
					<Route path="perfil" element={<CoachProfilePage />} />
					<Route path="boas-vindas" element={<WelcomePage />} />
				</Route>
			</Route>
		</Routes>
	);
}
