# Futsal coach portal round — plan (2026-12-21)

Mockups: https://claude.ai/artifact/PsEQ8wm6tMVDUMYiJV7Tcu (dashboard + game header A + reopen dialog).

## Decisions taken

| # | Item | Decision |
|---|------|----------|
| 1 | Result from live record | Written goal by goal while recording; final at "Terminar jogo". |
| 2 | Typed vs live conflict | At finish, if a hand-typed result differs, a dialog asks which to keep. |
| 3 | Later corrections | Result follows the record automatically. If the typed result was kept, each correction that changes the score asks again. |
| 4 | Where the result shows | Coach Início, Microciclo "Último jogo", team games list, public site + parent portal. |
| 5 | Public during game | Running score with an "Em curso" tag until finished. |
| 6 | Reopen finished game | Confirmation dialog; confirming undoes the finish (game back "em curso"). Triggers: header button, "Ao vivo" tab, offline game list on Início. |
| 7 | Avaliação (season stats) | Remove feature + data (tab, API, `player_principle_ratings`). |
| 8 | Avatars | Call-up lists (both columns), printed call-up sheet, per-player stats table + rotation rows, Esforço table. |
| 9 | Game header | Option A: scoreboard right, one row of three equal-width buttons. |
| 10 | Carga | Answered: effort (0–10) × minutes played (session-RPE, AU). No change requested. |
| 11 | Corrigir eventos | Totals editor by default (override numbers per team; goals stay events: add/remove goal with scorer); full event list behind "Editar eventos um a um". Overrides feed game and season stats; "repor o registado" clears one. |
| 12 | Game report | Remove "Por cinco em campo" and "5x4". Keep "Por tática" and "Por resultado". |
| 13 | Rotation chart | Half-time band with "1.ª/2.ª parte" labels; 5-minute axis ticks; goal dot hover = minute + scorer; bar hover = "Entrou · Saiu · duração", name hover = total. Tap does the same on tablet. |
| 14 | Season stats filter | Todos / Oficiais / Amigáveis / each competition; drives Época and Análise. |
| 15 | Coach scope | Atletas, Encarregados, Atividades, Horários = teams of the current season where I'm on staff. Headed activities no longer widen it. Activity detail lists only my rostered athletes. Read-only access to other teams' pages stays. |
| 16 | Dashboard | As mockup: Jogos (último resultado + próximo jogo per team), Esta semana, Alertas (replaces Para fazer), compact team links, no stat cards. |

## PRs (one concern per commit, each builds)

### PR 1 — Result from the live record (backend + frontend)
- Backend: on every accepted live line (append / correct / remove / reset), recompute score from the log and write `game_details.goals_for/against` + new `result_source` (`LIVE` | `TYPED`) and `live_state` (`NONE` | `IN_PROGRESS` | `FINISHED`). Migration V67.
- Server-side, so offline-queued lines set the result when they sync.
- `TYPED` source: live never overwrites; the frontend asks on finish / on score-changing correction, and the answer calls an endpoint that sets the source.
- Reset ("Reiniciar") clears a LIVE result back to empty and `live_state=NONE`.
- Reopen: a new `REOPEN` event type (or removing the FINISH line) sets `live_state=IN_PROGRESS`.
- Public agenda / palmarés / parent portal: show `IN_PROGRESS` as "Em curso".
- Frontend: confirmation dialog on the three entry points; finish dialog when typed ≠ live; games list, Microciclo, Início read the stored result.

### PR 2 — Game page tidy
- Header option A.
- Avatars in call-up lists and A4 sheet, Esforço table, per-player stats.
- Remove Por cinco + 5x4 panels.
- Rotation chart: half-time band, ticks, hovers.
- Totals editor + overrides table (V68) with the event list folded away.

### PR 3 — Season stats
- Filter (Todos / Oficiais / Amigáveis / competition) for Época and Análise; backend season logs carry `official` + `competitionId`.
- Remove Avaliação: tab, `PlayerRatingsView`, API, `playerRatings` flag, Análise ratings row, drop table (V69).

### PR 4 — Coach scope
- `CoachScopeService`: teams = current-season teams where coach is staff; drop headed-activity athletes; activity detail filtered to scope athletes.
- Tests for each of the four pages and their detail routes (403 out of scope).

### PR 5 — Coach dashboard
- New Início per mockup; new endpoint for per-team next/last game + alerts (or reuse calendar + todos).

## Grilling round 1 (settled)

- Branch `fix/coach-futsal-round-2026-12-21` off the tip of `fix/coach-live-round-2026-12-18`.
- One PR, one commit per concern; the five groups above are commit groups.
- Reopen = delete the FINISH line; clock continues from the finish second.
- Live goals (incl. extra time) set the score; extra time / penalties flags and penalty score stay typed, never overwritten.
- Overridable totals: shots, shots on target, fouls, cards, corners, set pieces, timeouts; never goals. Each has "repor o registado".
- Season filter remembered per team on the device.
- Keep `game_half_ratings` (team rating per half); only player principle ratings go.
- Scope season: current season's teams; with none yet, the most recent season where the coach has teams.
- Public "Em curso" drops 2h30 after kickoff and shows the score as final; coach side stays em curso until finished/reopened.
- Dashboard alerts: open injuries; no call-up for a game in 7 days; effort missing on a finished game; medical exam/documents missing or expired; game em curso 2h30+ after kickoff. Each links to its fix.
- No photo: initials circle (same as live court).

## Added in round 1

- Half-time view: minutes for every called-up player, not only the 5 who played least.

## Grilling round 2 (settled)

- Half-time: every called-up player, least first, photo + bar + minutes; title "Minutos por jogador, 1.ª parte".
- 0:00 players stay, on top, minutes in red.
- "Jogo terminado" screen: same list with 1.ª parte / 2.ª parte / total.
- Sent-off players keep their minutes plus an "Expulso" tag (injury tag: see round 3; the live record has no injury event today).
- Início for every sport: Jogos only where the sport has games (typed result when not recorded live); Esta semana and Alertas for all.
- Public "Em curso": score as of page load, no polling.
- Finish dialog offline: choice saved on the device, sent with the queued lines.
- Encarregado detail: only children on my teams.
- Before deploying the ratings drop: count prod rows; if any, tell the user first.

## Added in round 2

- Tooltip on "Carga" explaining it and how it is calculated.

## Grilling round 3 (settled)

- New live event INJURY ("Lesionou-se"): tap player → "Lesão" beside the cards; player tagged and greyed on the bench.
- Coming back on: a normal substitution; tag stays in the minutes list, greying stops.
- At "Terminar jogo": optional offer to open an injury record (game + minute filled). Skipped → Início alert "Lesão no jogo vs X por registar" until recorded or dismissed.
- Carga ⓘ (tap + hover) on every Carga header/label: game Estatísticas Esforço table, Voleibol Esforço tab, training attendance.
- Text: "Carga = esforço (0 a 10) × minutos jogados. Ex.: esforço 7 em 25 min = 175. Serve para comparar o desgaste entre jogos e treinos e ver semanas mais pesadas."

## Grilling round 4 (settled)

- Injury on "Rotações e golos": small mark on the player's row at the minute, hover "Lesão aos 12:40". Editable in the event list; not counted in season stats.
- "Dispensar" on the injury-to-record alert stored server-side per game + player (all devices, all staff). Other alerts clear only when fixed.
