# Treinos and Presenças for the other sports: plan (2026-12-23)

Mockups: https://claude.ai/artifact/XAHvv71iJUXTsQzCW5ZSW2

"Other sports" = every team whose `TeamFeatures.full` is false (all but Futsal and Voleibol).
Both rounds of the grilling are settled.

## What we found

- **Horários is empty** because `SchedulesPage.tsx` always starts filtered to "Pavilhão". Sofia's team trains in
  Ginásio Pequeno. The data is there; "Limpar filtros" shows it.
- **Trainings are created only when a coach presses the button** (`TeamCalendarService.generateTrainings`).
  Creating an activity already creates its default team, so there is a place to hook into.
- **Attendance already exists** for these sports (`AttendancePage`, "lean" mode) but only behind a calendar event.
  On a phone, marking an absence takes a tap, a sheet and a second tap; the reason is a free note.
- **Parents see the trainings.** A team without created trainings shows its timetable minus holidays; once
  trainings exist, their agenda shows those, holidays included.
- **Copied seasons** have no start date, so their trainings would run from 1 September until an admin sets one.

## Decisions, round 1 (user accepted all, 2026-12-23)

| # | Topic | Decision |
|---|-------|----------|
| 1 | Athlete list | Plantel goes. A name in Presenças opens the athlete's page, which gains "9 de 12 treinos"; Atletas stays in the menu. |
| 2 | Reasons | Doença, Escola, Família, Férias, Não avisou, Outro (free text). Não avisou or none = ABSENT, the rest = EXCUSED. Parents never see the reason. |
| 3 | Late arrivals | Gone for these sports; old records keep it. |
| 4 | Saving | One Guardar button, everyone present to start, unsaved marks kept on the device. |
| 5 | Holidays | Automatic trainings skip national holidays in every sport. Replaces the earlier "holidays keep their trainings" rule. A coach can still add one by hand. |
| 6 | Schedule changes | Trainings to come follow the activity (days, times, place, start date), except those edited, planned or recorded. Past ones never change; deleted ones never come back. |
| 7 | Existing teams without trainings | Created from release day to the end of the season. |
| 8 | Other events | Treinos only creates trainings; events that already exist still show. |
| 9 | Horários | Coaches start with every place; admins still start on Pavilhão. |

## Design

### 1. Team tabs of the other sports
- Presenças, Treinos, Galeria. A team opens on Presenças. Planos and Plantel go.
- Old addresses (`planos/*`, `plantel`, `presencas/:eventId`) redirect. Futsal and Voleibol do not change.

### 2. Presenças
- Strip of training days on top: recorded (9 de 12), to record (Marcar), to come. Opens on today's
  training, else the latest past one (decision 13).
- One row per athlete, everyone present to start, ✓ and ✗ always visible. ✗ opens the reasons under the row.
- One Guardar button with the count; the draft stays on the device, as today.
- Editar changes day, time and place, and holds Apagar este treino. "Juntar alguém" keeps guests and trials.
- Reuses `attendanceSheet.ts`, `GuestDialog`, `ChipGroup`, `Avatar`, `Dialog`, `ConfirmDialog`. New shared pieces:
  `SessionStrip`, `PresenceToggle`, `AbsenceReasonPicker`, each with its own test.
- Backend: `session_attendance.absence_reason` (new migration), checked against the status.

### 3. Treinos
- Semana, Mês, Ano. Every training opens its Presenças. Colours say recorded, to record, to come.
- Reuses `CalendarMonth`, `PeriodStepper`, `NavTabs`; the year becomes month cards that fit a phone.
- Novo treino creates one, with an optional weekly repeat.

### 4. Automatic trainings, all sports
- Created with the activity's default team, with every new team, and for the activities copied to a new season.
- Changing the schedule, place, start date or a team's own schedule updates the trainings to come (decision 6).
- The "prepare the season" screen goes. Teams that have none get theirs once (decision 7).
- A training deleted by the coach must not come back on the next update.

### 5. Horários
- Coaches start with no place filter (decision 9).

### Facts that shape the work
- The athlete page shows no attendance today, so "9 de 12 treinos" is new there (the per-team summary exists).
- Nothing records that a training was deleted, so decision 6 needs a small table of skipped days per team.
- No screen lets a coach set a pause or an earlier end: the season always runs to 31 July.
- `CoachTodoService.attendanceTodos` does not look at the squad, so teams with no athletes would get alerts.
- `POST events/delete` already deletes several trainings at once (used by the Futsal UT page).

## Decisions, round 2 (user accepted all, 2026-12-23)

| # | Topic | Decision |
|---|-------|----------|
| 10 | Deleting a recorded training | Allowed, with a warning that says how many presences are lost. It leaves the parents' history; nobody is emailed. |
| 11 | Deleting several | "Selecionar" in the month view of Treinos, as on the Futsal UT page. |
| 12 | Editing | Only that one training. Permanent changes are the admin's, on the activity. |
| 13 | When presences open | From the start of the training day. Presenças opens on today's training, or the latest past one. |
| 14 | Holiday trainings that exist | Deleted on release when to come and never edited, planned or recorded, in every sport. Show the production count to the user before it runs. |
| 15 | Repeating | Novo treino keeps the weekly repeat, unticked. |
| 16 | Guests | "Juntar alguém" keeps an athlete of the same sport and a child on trial. |
| 17 | Teams without athletes | No "sem presenças" alerts. |
| 18 | Copied seasons | Trainings from the first weekday of September, adjusted when the start date is set. |

## Order

One branch from `main` (PR #62 is merged), one concern per commit:
1. Horários filter
2. Automatic trainings and keeping them in step
3. Absence reason (migration, API)
4. Presenças tab
5. Treinos tab, old addresses, tabs
6. Tests and a browser walk on phone and tablet as Sofia, then as Ricardo to confirm Futsal is unchanged
