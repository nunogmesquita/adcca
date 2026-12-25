# Novidades: what is new in each portal (2026-12-24)

Status: BUILT 2026-12-25 on `feat/novidades`. Every decision below is the user's.

Mockups: https://claude.ai/artifact/VA4e97KhqZMvFBvYEs7Fos

## Goal

Someone who signs in to a portal finds out, in a few seconds, what changed there since they last looked. They only
hear about changes they can see and use. Nothing new means nothing on screen asking for attention.

## What we found

- **One frame for the three portals.** Admin, coach and parent all use `PanelShell`, so one component covers all of
  them. Its top bar already has room for actions; the admin bell sits there.
- **The bottom right corner is busy.** Already there: the success and error messages (`bottom-6 right-6`), the phone's
  tab bar, the bar for selected rows, and the sticky Guardar bars on Presenças, plano de treino, convocatória and
  avaliações. A round button there would cover Guardar on some of them. The live game uses the same frame too.
- **"i" already means something else.** `InfoTip` is a round "i" next to labels that explains a term.
- **The bell is for work to do**, and only admins have one. News about the site is a different thing.
- **Nobody's last visit is stored.** Admins have no row in our database, only a Cognito account. Coaches have a row
  and a Cognito account. Parents and co-guardians have a row and sign in with a code by email.
- **What a coach sees depends on the sport.** Futsal and Voleibol get the whole portal, the other sports a lean one,
  and a few things are Futsal only.
- **One person can use several portals**: admin and coach, or coach and parent.
- **A lot ships.** About 80 feat/fix commits between 21 and 24 December, most for coaches. Listing them all would be noise.

## Shape

1. **A list of entries**: date, portal(s), sport(s) if it matters, title, one or two sentences, optional link to the page.
2. **A Novidades button in the top bar** of the portal, always in the same place, with a dot while there is something unread.
3. **A small "Temos novidades!" card** in the bottom right, only on Início and only while something is unread.
   Opening or closing it makes it go away until the next entry.
4. **What each account has seen** is kept per account and portal in our database, so it is the same on the phone and
   the computer.

## Corner cases

| Case | Behaviour |
|---|---|
| First sign-in of a new account | Treated like any other: entries of the last 60 days are marked as new |
| Launch day | No entries yet: no button, no card, until the first entry the person can see |
| Away for months | At most the 10 entries of the list, and only those of the last 60 days, are marked as new |
| Signs in often but never opens the list | Stays unread until opened or closed, or until the entry is too old |
| Two devices, or two tabs | Read on one is read on all, at the next page load |
| Shared tablet or computer | Kept by account, not by browser |
| Admin who is also a coach | Each portal has its own list and its own read state |
| Coach who changes sport, or has several | The list follows the sports they have now |
| Coach of a lean sport | Never sees entries about pages they do not have |
| Coach with no team or sport yet | Same rule as the menu today: treated as having the whole portal |
| Admin opening the coach portal | Sees the coach entries of every sport |
| Co-guardian | Own account, so own read state; does not see entries marked "main guardian only", unless main guardian of another child |
| Entry links to a page this person does not have (Férias e Colónias closed, say) | Entry without the link |
| Two entries published on the same day | Read state is by entry order, not by date |
| Entry corrected after publishing | Text changes, it is not marked as new again |
| Entry withdrawn, or feature removed | Disappears for everyone, and the dot with it |
| Page open since before the deploy | Shows up at the next page load; no live updates |
| New page, old backend during a deploy, or the request fails | No dot and no card; the portal works as always, no error message |
| Offline in the live game | Nothing shown: a request that fails is silent |
| Live game, forms, dialogs, printing | The card never appears there, and nothing of this is printed |
| Another message at the same time (success, error, missing season, idle warning) | The card gives way |
| Dark theme, keyboard, screen reader, reduced motion | Same rules as the other panels; the card never steals the focus |
| Parent archived or anonymised | Their read state is deleted with the account data |
| Installable app with push (planned) | Novidades is not pushed to phones |

## Out of scope

The public site, emails and push, comments or reactions, statistics of who read what, and translations.

## Decisions

| # | Topic | Decision | State |
|---|-------|----------|-------|
| 1 | Who gets it | The three signed-in portals, each with its own list. Not the public site nor the login page | Decided 2026-12-24 |
| 2 | Where it lives | Top bar button with a dot, plus the corner card on Início while something is unread. The always-there corner button was compared in the mockups and dropped | Decided 2026-12-25 |
| 3 | Who writes, and where | In the code: drafted with each feature, text approved in the PR, live with the feature | Decided 2026-12-24 |
| 4 | What "new" means | New until the person opens the list or closes the card, not merely until the next visit | Decided 2026-12-24 |
| 5 | Where read state is kept | Per account and portal, in our database | Decided 2026-12-24 |
| 6 | Relevance | By portal for everyone; also by sport for coaches | Decided 2026-12-24 |
| 7 | What deserves an entry | Only what people will notice or can now do; no small fixes or visual tweaks | Decided 2026-12-24 |
| 8 | Launch day | No entries: the list starts empty and fills from the next change on. Replaces the earlier "three entries per portal" | Decided 2026-12-25 |
| 9 | How many | The 10 latest entries the person can see, read ones included; older ones drop off | Decided 2026-12-24 |
| 10 | How long it stays new | 60 days, even if never opened | Decided 2026-12-24 |
| 11 | What an entry contains | Date, title, at most two sentences, optional link. No images or categories. Formal tone | Decided 2026-12-24 |
| 12 | Several changes at once | Related changes for the same people in one release are one entry | Decided 2026-12-24 |
| 13 | Corner card | Shows the newest title; a click opens the same list as the top bar button; an X closes it | Decided 2026-12-24 |
| 14 | Dot or number | A plain dot | Decided 2026-12-24 |
| 15 | Name | "Novidades", with an icon different from the admin's Notícias | Decided 2026-12-24 |
| 16 | Co-guardians | An entry can say "main guardian only". Whoever is the main guardian of at least one child sees everything | Decided 2026-12-24 |
| 17 | Smaller behaviours | A corrected entry is not new again; a withdrawn one disappears for everyone; a link the person cannot open is left out; coaches with no team or sport, and admins in the coach portal, see every sport | Decided 2026-12-24 |
| 18 | Icon | Megaphone (`campaign`) | Decided 2026-12-25 |
| 19 | Card style | The club scarf stripe on top (`ScarfStrip`) | Decided 2026-12-25 |
| 20 | New accounts | No special case, so no creation date to look up: the 60 days already limit what is marked as new | Decided 2026-12-25 |
| 21 | Button with an empty list | Hidden until there is an entry the person can see | Decided 2026-12-25 |
| 22 | Keeping it going | Whenever something people will notice is finished, an entry is proposed, or why none is needed, and its text waits for the user's OK | Decided 2026-12-25 |
| 23 | How it is built | One PR, on a branch straight from `main` in this checkout, no worktree | Decided 2026-12-25 |

## Build

The entries and the filtering live in the frontend, which already knows the coach's sports and the guardian's role. The
backend only remembers, per account and portal, the number of the last entry read.

- **Entries**: `features/whats-new/entries.ts`, a typed list, empty at launch. Each has a number that only goes up, a
  date, a portal, a title, a text, and optionally sports, "main guardian only" and a link. A test checks that numbers
  are unique and in order, texts have at most two sentences, and links are paths of the entry's own portal.
- **What counts as new**: number above the last one read, and at most 60 days old. Reading stores the highest number the
  person can see. The stored number never goes down, so two tabs cannot undo each other.
- **Database (V86)**: `whats_new_reads` with account, portal, last entry read and when. The account is the Cognito id for
  admins and coaches, and the parent's id for parents and co-guardians.
- **API**: read and save the number. Admin and coach through the sign-in token, each only for a portal their role opens;
  parents through their verification token under `/api/v1/parent`. An account can only touch its own row.
  Named "whats-new", as `/news` is already the Notícias.
- **Deleting a parent for good** (`PermanentDeletionService`) also deletes their row.
- **Screen**: `WhatsNewButton` in the top bar of `PanelShell`, `WhatsNewCard` on the Início of each portal, both fed by
  one `WhatsNewProvider`. The list looks and behaves like the bell's panel. The card stays below the messages, dialogs and the phone
  menu, and leaves room above the tab bar.
- **When the server does not answer**: no dot and no card. The list still opens, because the entries are in the page.

### Adding an entry

Put it first in `WHATS_NEW` in `features/whats-new/entries.ts`, with the next number (shared by the three portals) and
the day it goes live. The text waits for the user's OK. To correct one, keep its number; to withdraw one, delete it and
do not use its number again.

### Commits

1. Backend: the table, the endpoints and the deletion, with integration tests.
2. Frontend: the entries' format, what is new and for whom, with tests.
3. Frontend: the button and the list, in the three portals, with tests.
4. Frontend: the corner card on the three Início pages, with tests.
5. Docs: this plan.

### How it is checked

With entries that exist only in the tests, as there are none at launch: a coach of each kind, a main guardian and a
co-guardian, an admin who is also a coach, 60 days, a withdrawn entry, a failed request. Then by eye in the browser, on
laptop and phone, light and dark, with temporary entries that are not committed.
