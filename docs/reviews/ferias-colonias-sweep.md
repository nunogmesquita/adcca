# Férias Desportivas + Colónias sweep — report and fix plan (2026-11-30)

## Context
Both features were released recently, and Férias was reworked in #303–#305 (deployed 2026-11-27, Flyway v40). The signed-in pages, emails, ifthenpay and the S3 poster path were never checked live. This was a read-only review on main (a073b171) plus the two commits on `fix/flaky-tests`. **Prod has live Férias bookings**, so money bugs are Blockers.

User decisions (2026-11-30):
- **EE entry:** keep the Parent row (billing, portal and offers depend on it), but hide camp-only parents (no athletes, no club enrolment) from the admin EE list and its derived views.
- **Ligar irmãos:** siblings already linked show **ticked and locked** ("já ligado"). Removing one stays on "Retirar desconto". No unlink in this pass.

Grilled decisions (all accepted 2026-11-30):
- **Q1 Refunds:** Colónias refunds go in the same manual refund list as Férias. `ferias_refunds` becomes `camp_refunds`. No account credit.
- **Q2 B1 prod data:** read-only query first, then a correcting SQL that the user reviews and runs. No data migration on money rows.
- **Q3 Billing failure:** bell item plus a manual "Faturar novamente" button; no automatic sweep. The email says "os dados de pagamento seguem em breve".
- **Q4 Offers:** only the main EE sees and answers waiting-list offers. Offers are hidden from co-guardians.
- **Q5 Colónias eligibility:** the public form requires ANO_3 or ANO_4; admins can bypass it.
- **Q6 Late Colónias sign-up:** the public form refuses once today (Lisbon time) is after `startDate`; admins can still enrol.
- **Q7 Colónias dates:** an edition can't move to another month once it has enrolments. Shifting dates within the same month is still allowed.
- **Q8 Archived EE:** a camp sign-up reactivates the EE and raises a bell item.
- **Q9 Camp-only EEs:** hidden from the EE list, the EE search and the coach guardian views. A "Só campos de férias" filter still shows them. Portal login, billing and emails are unchanged; the monthly batch still iterates them.
- **Q10 Colónias emails:** add a waiting-list email and a cancellation email. Fix the confirmation copy (formatted dates, "fatura de <mês>").
- **Q11 PRs:** four PRs, merged A → B → C → D. D may slip to later.
- **Q12 Refunds panel:** a shared `CampRefundsPanel` on both admin pages, with one bell item, "Devoluções pendentes".
- **Q13 Migrations:** PR A's V41 does the whole refund-table change: rename to `camp_refunds`, add `source`, add a nullable `colonias_enrollment_id`, and a check that exactly one enrolment FK is set. PR B adds V42 only for the Colónias INVOICED backfill.
- **Q14 Retry:** one shared "billing failed" bell item and retry action, used by both the Férias billing failure (B2) and the Colónias catch-up failure (M14).

Status: report only. Nothing is implemented until the fix batches below are approved.

Evidence for every finding is "read in code only" unless it says otherwise. No tests were run in this pass.

---

## Phase 1 — Map

| Concept | Férias | Colónias | Shared? |
|---|---|---|---|
| Enrolment | `FeriasDesportivasEnrollmentService.enrollWithDays`; `FeriasDesportivasController` | `ColoniasEnrollmentService.enroll`; `ColoniasController` | `PublicSubmitterResolver`, `ParentEnrollmentGuard`, `ChildIdentity`, `PublicEditionEnrollmentResponse`, FE `features/shared/steps`, `programSteps` |
| Waitlist | Offers with expiry: `FeriasWaitlistService`, `FeriasOfferScheduler`, `FeriasOffer` (V38), FE `FeriasWaitlistPanel`, `FeriasOfferPanel` | FIFO auto-promote: `WaitlistPromotionService.promoteForColoniasEdition` | N (different models, by design) |
| Pricing/discounts | `FeriasPricing`, `FeriasBookingPrices`; sibling + educator % (best of the two); snapshot (V34); FE `feriasPricing.ts` | Flat `edition.price` | N (different rules) |
| Age rules | 6–13 by start year (`requireEligibleAge`, FE `feriasAge.ts`, `CampEligibility.feriasAge`) | Portal gate ANO_3/ANO_4 only (`CampEligibility.coloniasYear`); none on the server | Partly |
| NIF | Child NIF required for a new child (V32) | Not collected | N |
| Season/dates | `FeriasCalendar` (holidays + closed days, V33), unique (season, type) (V37) | Free-text season, `billingMonth` set at enrol | N |
| Poster | `DocumentService` FERIAS_POSTER; FE `FeriasPosterFeature/Strip`, `PosterFrame` | None | — |
| Emails | `FeriasNotifier` → `ferias-booking.html` (after commit, async) | `colonias-confirmation.html`, `sendEditionWaitlistOpening` | `EmailService.afterCommit` |
| Invoices | Own off-cycle invoice per booking: `FeriasBillingListener`/`FeriasBillingService`, `FeriasRefund` (V35) | Monthly batch `InvoiceGenerationService.addColoniasCharges` + `CampCatchUpBillingListener` | `InvoiceAdjustmentService` (delete) |
| Capacity | Per day (`FeriasAvailability`), edition row lock | Per edition, `CapacityHelper`, edition row lock | Lock pattern only |
| Cancellation | Invoice reduced or cancelled, refund row, siblings repriced, email | Status flip + promote only | N (**divergence, see H4**) |
| Admin list/export | `FeriasDesportivasAdminPage`, `feriasEnrollments.config`, `AttendanceExportDialog` | `ColoniasAdminPage`, `coloniasEnrollments.config` | `EnrollmentDetailShell`, `EditionInfoBar` |
| Parent view | `ParentCampsPage`, `ParentPortalService.camps` (payment, days, offers) | Same page and DTO, no payment summary | `PortalCamp` DTO |
| Roles | All admin routes under `/api/v1/admin/**` are ADMIN-only. Coaches have no access. Public: GET editions + POST enrolment (rate-limited, email-verified) | Same | `SecurityConfiguration`, `PublicRateLimitFilter` |
| Tests | `FeriasDesportivasControllerIT` (80), `FeriasDesportivasEnrollmentServiceTest` (58), `FeriasBillingServiceTest`, `FeriasPricingTest`, e2e `ferias.spec.ts`. **No unit tests** for `FeriasSiblingService`, `FeriasWaitlistService`, `FeriasOfferScheduler`, `FeriasAvailability` | `ColoniasControllerIT`, `ColoniasEnrollmentServiceTest`, `WaitlistPromotionServiceTest`. **No** `CreateColoniasEnrollmentForm` test | |

Business rules: Colónias are for ANO_3/ANO_4 on the public form (confirmed, Q5), stay billed monthly, and have no discounts (assumed from the code; no discount fields exist).

---

## Phase 2 — Findings (most severe first)

### Blocker

**B1 — Férias refunds counted twice after a second reduction** · Férias · BE
- **Where:** `service/FeriasBillingService.kt:210` (`bill`) and `:105-108` (`preview`).
- **What's wrong:** `delta = target − sum(live line netAmount)`. A paid line keeps its full amount, and earlier `FeriasRefund` rows are never subtracted.
- **Scenario:** 5 days × €20 paid. Remove 1 day → €20 refund (correct). Remove another day → delta = 60 − 100 = −40 → a second €40 refund (should be €20). Re-adding a refunded day → delta 0 → nothing charged, and the refund is still pending.
- **Fix:** billed = live lines − refunds created by `giveBack`. Add a `source` column (`REDUCTION` / `SUPERSEDED_PAYMENT`) in V41 (the table becomes `camp_refunds`, Q13), so `creditInstead` refunds aren't subtracted. Same in `preview`. Existing prod rows: query 1 below, then a hand fix the user approves (Q2).
- **Test:** `FeriasBillingServiceTest`: reduce twice, reduce then add back, reduce then cancel.

**B2 — Billing failure tells parents "Não há nada a pagar", and nothing retries** · Férias · BE
- **Where:** `service/FeriasBillingListener.kt:28-33`, `templates/email/ferias-booking.html:87`.
- **What's wrong:** any exception maps every outcome to null. The email then says nothing is owed. The comment promises an "admin retry", but none exists. In the non-joint path, invoices that already committed are left out of the email too.
- **Fix:**
  - Catch per booking id.
  - Pass `billingFailed` to the template ("os dados de pagamento seguem em breve").
  - Add an admin bell item "Faturação Férias falhou", plus a `POST /admin/ferias-desportivas/enrollments/{id}/bill` retry.
- **Test:** listener unit test where `bill` throws for one id; template preview test.

### High

**H1 — "Ligar irmãos" opens blank; linking accepts non-siblings** · Férias · FE + BE · *(user-reported)*
- **Where:**
  - `frontend/.../FeriasEnrollmentDetailPage.tsx:418` (`setPicked([])`), `:496`, `:480` (`dirty` hard-coded).
  - `FeriasSiblingService.kt:62-69` (candidates have no linked flag; unordered pick per child, so ids can differ from `siblingsOf` in `FeriasDesportivasEnrollmentService.kt:555-561` for a child with confirmed + waitlisted bookings).
  - `FeriasSiblingService.kt:73-98`: `link()` accepts cancelled ids or the child's own other booking, so the discount is given with no real sibling.
- **Fix:**
  - BE: add `linked: Boolean` to the candidate DTO, and pick the same booking per child in both lists (confirmed first).
  - BE: refuse cancelled siblings and groups with fewer than 2 distinct `childKey`s.
  - FE: pre-tick and disable linked siblings with a "já ligado" hint. Save is enabled only for new ticks. `dirty` = new ticks exist.
- **Test:** FE detail test with `siblings` non-empty → the box is ticked and disabled. BE: link with a cancelled id → 400; candidates mark linked.

**H2 — Camp-only EEs appear as club EEs** · both · BE · *(user-reported)*
- **Where:** `ParentService.getParents` `:190-192` (`findAllActive`) and `ParentService.kt:155` (`searchParents`). Camp-only parents also reach `CoachFamilyService.kt:83` and are iterated by `InvoiceScheduler.kt:65`.
- **Fix:**
  - A `ParentRepository` query "active parents with ≥1 athlete or ≥1 EnrollmentSubmission", used for the EE list, search and coach guardians.
  - Expose `campOnly` and add a "Só campos de férias" filter so admins can still find them.
  - Leave the portal login and camp billing unchanged.
- **Test:** `ParentService` IT: a camp-only parent is absent by default and present with the filter.

**H3 — Colónias status never becomes INVOICED** · Colónias · BE
- **Where:** `InvoiceGenerationService.kt:189-195`, `:440-451`.
- **Effects:**
  - `PendingPurchases.kt:49` blocks archiving the EE (`ParentService.kt:317`) and erasure (`PermanentDeletionService.kt:60,73`) forever.
  - The portal shows PENDING forever.
  - Erasure scrubs billed rows.
- **Fix:** set INVOICED in `addColoniasCharges` and the catch-up path (same as `EquipmentOrderBilling.markInvoiced`). Backfill in V42: rows with a live invoice line → INVOICED (query 2 below shows how many).
- **Test:** `InvoiceGenerationServiceTest`; archive a parent after billing.

**H4 — Cancelling a Colónias place leaves the invoice and refund untouched** · Colónias (reuse with Férias) · BE
- **Where:** `ColoniasEnrollmentService.kt:130-147`.
- **What's wrong:** a SENT invoice still asks for the place; a PAID one owes money back with no record; no email is sent.
- **Fix:** on cancel, remove the unpaid line through `InvoiceAdjustmentService` (already used on delete). For a paid line, record a refund owed. Refunds go to the shared `camp_refunds` list and `CampRefundsPanel` (Q1, Q12). Send a cancellation email (Q10).
- **Test:** `ColoniasEnrollmentServiceTest`: cancel when unpaid, when paid, when waitlisted.

**H5 — Public day picker accepts today and past days** · Férias · FE
- **Where:** `FeriasDayPicker.tsx:55-66,100-108`. The backend refuses them (`FeriasDesportivasEnrollmentService.kt:233`), so the parent only fails at submit.
- **Fix:** add a `minDate` prop (tomorrow) for the public form and the siblings editor; the admin form passes none.
- **Test:** `FeriasDayPicker.test`.

**H6 — Attendance export lists waitlisted children** · Férias · FE
- **Where:** `AttendanceExportDialog.tsx:43`.
- **Fix:** filter `!e.waitlisted`, and use `openDays(edition)` instead of all weekdays (`:44`), so holidays and closed days aren't columns.
- **Test:** new `AttendanceExportDialog.test`.

**H7 — Deleting a poster leaves the DB row** · Férias · BE
- **Where:** `FeriasDesportivasController.kt:148-153`. It has no `@Transactional`, so it inherits class-level `readOnly = true`. The S3 object is deleted, but the `documents` row is not, so the public page links to a missing file.
- **Fix:** add `@Transactional`.
- **Test:** the IT uploads a poster, deletes it, and asserts that `posterUrl` is null. The existing IT deletes from an edition without a poster.

### Medium — backend
| ID | Feature | Where | What / fix | Test |
|---|---|---|---|---|
| M1 | Férias | `FeriasWaitlistService.kt:91-104,120-129` | Offer is checked before the lock and never re-read. A double-click or the expiry race gives a double confirm or an "expired" email after accepting. → Add `findByIdForUpdate` on `FeriasOffer` and re-check OPEN after locking, in both `answer` and `expireOffers`. | Service test with a stale offer |
| M2 | Férias | `FeriasWaitlistService.kt:119-131` | All expiries run in one transaction, so one bad booking rolls back every expiry, every 10 minutes. → One `REQUIRES_NEW` per offer through a separate bean. | Unit test where one offer throws |
| M3 | Férias | `FeriasWaitlistService.kt:65-71,172-176` | Offers today's and past days (deadline now + 2h). → Filter `free` to after today. | Unit test |
| M4 | Férias | `FeriasDesportivasEnrollmentService.kt:530-551`, V35:6, V38:6 | Deleting a booking cascade-deletes refunds owed and open offers, and held places are never re-offered. → Refuse delete while refunds exist; call `promoteFromWaitlist` if it had an open offer. | IT |
| M5 | Férias | `FeriasDesportivasEnrollmentService.kt:491-505`, `childKey` | Editing the NIF on one booking splits the child, so a lone child can keep the sibling discount. The age and NIF checks are also skipped. → Apply identity edits to all of the child's live bookings and re-validate. | Service test |
| M6 | Férias | `ferias-booking.html:25`, `FeriasSiblingService.kt:51,109` | DISCOUNT_REMOVED always says "não há outro irmão inscrito", even for an educator rejection or an admin rejection, and even when the price didn't change. → Separate change kinds; skip the email if the total is unchanged. | `EmailTemplatesPreviewTest` |
| M7 | both | `ParentPortalService.kt:304-322`, `FeriasWaitlistService.kt:94`, `ParentPortalCampOptionsService.kt:32` | Co-guardians see offers but answering gives a 404; `hasBookings` ignores co-guarded children. → Hide `offer` for non-main guardians (main EE only, Q4). | `ParentPortalIT` |
| M8 | Colónias | `ColoniasEnrollmentService.kt:45-56` | Can sign up for an edition that has started or ended, which triggers a catch-up invoice. → Refuse public sign-up when today (Lisbon) > `startDate`. | Service test |
| M9 | Colónias | `ColoniasEnrollmentService.enroll` | No server eligibility rule (`schoolYear` is free and optional). → Require ANO_3/ANO_4 on the public path (admins bypass, Q5). | Service test |
| M10 | Colónias | `ColoniasEditionService.kt:41-53` | Changing edition dates leaves `billingMonth` stale. → Refuse a month change while enrolments exist (mirrors Férias `refuseShuttingBookedDays`). | Service test |
| M11 | Colónias | `ColoniasController.kt:187-196` | Admin can set an `athleteId` and a `parentId` that disagree. → Derive the parent from the athlete (as Férias does). | IT |
| M12 | Colónias | `ColoniasEnrollmentService.kt:66-70` | Duplicate check is per parent only; another guardian can book the same child twice. → Check across the edition by athlete id (as Férias does). | Service test |
| M13 | both | `ParentService.kt:113-114`, `FeriasDesportivasController.kt:548` | A camp sign-up (or an admin-typed, unverified email) silently un-archives an EE. → On camp paths, reuse without clearing `deletedAt`, and add a bell item. | Service test |
| M14 | Colónias | `CampCatchUpBillingListener.kt:37-55` | A failure is swallowed inside a rollback-only transaction, with no retry and no bell. → Separate generation and delivery transactions; raise an admin notification. | Listener test |

### Medium — frontend
| ID | Feature | Where | What / fix |
|---|---|---|---|
| M15 | Férias | `FeriasDesportivasEnrollmentPage.tsx:367`, `StepFeriasSummary.tsx:78-87` | Athlete path: the summary ignores `isEducatorChild`, so the total shown is higher than the charge. → Add the flag to `AthleteSearchResult`. |
| M16 | Férias | `FeriasEnrollmentDetailPage.tsx:362-368` | The change-days dialog shows the running total at current edition rates with no discount. → Hide the picker pricing; the review step is the source of truth. |
| M17 | both | `EnrollmentDetailShell.tsx:172-178` | Any load error shows "não encontrada". → Render `LoadError` with retry. |
| M18 | both | `EnrollmentDetailShell.tsx:188`, both `*.config.tsx` | The list badge says "Lista de espera" but the detail, filter, groups and export say "Pendente"; the PENDING filter includes waitlisted rows. → Use `campStatus` everywhere and add a WAITLISTED filter. **(shared fix)** |
| M19 | both | `FeriasDesportivasAdminPage.tsx:95-101`, `ColoniasAdminPage.tsx:60-66` | `handleToggleOpen` has no catch. → `reportRequestFailure`. **(shared)** |
| M20 | both | `CreateFeriasEnrollmentForm.tsx:44-49`, `CreateColoniasEnrollmentForm.tsx:45-51,100-102`, `ColoniasEditionForm.tsx:40-43`, `FeriasEditionForm.tsx:157,199`, `EnrollmentDetailShell.tsx:131`, `useOpenFeriasEditions.ts:16` | Fetches without a catch, so the spinner spins forever, or holidays silently show as open days. → `LoadError` + retry. |
| M21 | Férias | `CreateFeriasEnrollmentForm.tsx:89-99,170-179` | "Atleta ADCCA" ticked with none picked submits an empty name; no age check. → Guard; `validate={isFeriasAge}`. |
| M22 | Colónias | `ColoniasEnrollmentPage.tsx:139,280-283` | A waitlisted family is told "Inscrição efetuada… nota de liquidação". → Waitlist message (reuse the Férias `successMessage` pattern). Backend: add a Colónias waitlist email (L-level, same batch). |
| M23 | Colónias | `StepColoniasSummary.tsx:39,41,50`, `StepEditionSelect.tsx:47`, `CreateColoniasEnrollmentForm.tsx:252-256`, `ColoniasEnrollmentDetailPage.tsx:161-167` | Raw ISO dates and `ANO_3` shown to parents; the admin types the school year as free text. → `formatDate`, `formatSchoolYear`, and a `SelectField` with shared `COLONIAS_SCHOOL_YEARS`. Also the email shows ISO dates (`ColoniasEnrollmentService.kt:99`) and wrong "próxima fatura mensal" copy. |
| M24 | Férias | `FeriasDesportivasAdminPage.tsx:170-194` | "Email aos EE" and "Exportar presenças" buttons sit below the table on phones, against the header-only chrome rule. → Move them to `AdminListPage` `menuActions`. |
| M25 | Férias | `FeriasDayPicker.tsx:141-147` | The week "select all" checkbox has no label. → `aria-label`. |

### Low
Both (BE):
- L1: `LocalDate.now()` without the Lisbon clock (`FeriasDesportivasEnrollmentService.kt:233,241`, `CampCatchUpBillingListener.kt:31`). Prod is safe thanks to the JVM flag; CI and dev are not.
- L2: An auto-closed Férias edition never reopens after a cancellation (`FeriasDesportivasEnrollmentService.kt:80-84`).
- L3: A free day isn't offered to a child who already has an open offer; there is no re-offer after `answer` (`FeriasWaitlistService.kt:63`).
- L4: The public athlete path trusts the typed birth date for the age check (`FeriasDesportivasController.kt:402-403`). → Use `athlete.birthDate`.
- L5: Validation gaps: Férias public `parentEmail`/`parentPhone` lack `@Email`/`@Pattern` (Dtos:252-256); `siblings` has no `@Size`; `dailyPrograms` dates aren't range-checked; Colónias `season`/`schoolYear` have no `@Size`, so long values give a 500.
- L6: Colónias lock order: the edition is loaded before the lock (`ColoniasEnrollmentService.kt:45-47`).
- L7: No `@Version` on `FeriasDesportivasEnrollment`/`FeriasOffer`/`FeriasRefund` (latent).
- L8: Dead code: `calculateDayBasedPricing`, `listByParent`, `listByParentAndMonth`, both `findByParentIdAndBillingMonth`, `CampProgram` (single value), `@Size` on response DTOs.
- L9: No Colónias items in the admin bell.

Frontend:
- L10: Days dialog: the confirm button label is wrong when days are full (`:379`).
- L11: `dirty` is hard-coded (`:345`).
- L12: Save isn't disabled while the edition hasn't loaded (`:283-293`).
- L13: `new Date().toISOString()` UTC slip (`FeriasDesportivasAdminPage.tsx:43`). → `todayIso()`.
- L14: No `min` on end date and capacity (both edition forms).
- L15: A discount toggled on with no value saves silently (`FeriasEditionForm.tsx:285`).
- L16: Cross-month week label "30–3 jun" (`FeriasDayPicker.tsx:32-38`).
- L17: Raw birth date, and an admin i18n key in the public summary (`StepFeriasSummary.tsx:104,118`).
- L18: `" ()"` guardian on the Colónias athlete path (`StepColoniasSummary.tsx:45`).
- L19: A full Colónias edition without a waitlist is still selectable.
- L20: "Não quero estes dias" has no confirmation (`FeriasOfferPanel.tsx:68`).
- L21: Radios lack `name`/fieldset (`CreateColoniasEnrollmentForm.tsx:182`).
- L22: `aria-label` hides the description (`AttendanceExportDialog.tsx:195`).
- L23: Tabs use `aria-pressed` and a colour dot only (`FeriasDesportivasAdminPage.tsx:214`).
- L24: Colónias uses the Férias search placeholder (`coloniasEnrollments.config.tsx:66`).
- L25: No double-click guard (`FeriasRefundsPanel.tsx:58`, `FeriasWaitlistPanel.tsx:68`).
- L26: Dead FE code: `selectedDays` export value, `admin.feriasDesportivas.tabs.*`, edition cards in `StepDaySelect`, double fetch in `FeriasDesportivasPage.tsx:27-28`.

### Checked and clean
- **Per-day and per-edition capacity:** an edition `PESSIMISTIC_WRITE` lock is taken before counting on every booking path; open offers count as taken.
- **Férias pricing:** week, edition and day "cheapest wins"; HALF_UP rounding; sibling vs educator is best-of, never summed; price snapshot and backfill. FE `feriasPricing.ts` matches the BE.
- **Calendar:** weekends, computed holidays and closed days excluded; edition edits can't shut booked days.
- **Age:** the 6–13 rule is the same in BE, FE and the portal.
- **Offer deadline:** maths correct; ShedLock on the scheduler.
- **Emails:** sent after commit and async; SES failures are logged, never rethrown.
- **Invoices:** unpaid invoices are reissued with new references, and old references expire; zero invoices are cancelled quietly; payment on a superseded reference creates a refund row, not credit.
- **Security:**
  - Every camp admin route is ADMIN-only; coaches have no camp access.
  - Public routes need email verification and are rate-limited.
  - There is no IDOR on public or portal routes, and the portal answer endpoint checks ownership.
- **Poster upload:** raster images only, extension taken from the content type, key scoped to the edition, presigned GET.
- **Migrations V29–V40:** nullability matches the entities; refund `CHECK > 0`; unique (season, type); indexes on FKs.
- **Code markers:** no TODO/FIXME in the camp files.
- **FE:** no `new Date('YYYY-MM-DD')` pitfalls apart from L13. The public pages have loading, retry and closed states, and drafts are saved.

### Prod read-only queries (run before deploying PR A/B)
```sql
-- 1. B1: Férias bookings with more than one refund (possible double counting)
SELECT enrollment_id, count(*), sum(amount), array_agg(reason ORDER BY created_at)
FROM ferias_refunds GROUP BY enrollment_id HAVING count(*) > 1;

-- 2. H3: Colónias places already billed but still PENDING
SELECT ce.id, ce.status, i.status AS invoice_status
FROM colonias_enrollments ce
JOIN invoice_line_items li ON li.colonias_enrollment_id = ce.id
JOIN invoices i ON i.id = li.invoice_id
WHERE ce.status = 'PENDING' AND i.status <> 'CANCELLED';

-- 3. H2: camp-only EEs that show in the EE list today
SELECT count(*) FROM parents p
WHERE p.deleted_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM athletes a WHERE a.parent_id = p.id)
  AND NOT EXISTS (SELECT 1 FROM enrollment_submissions s WHERE s.parent_id = p.id);
```

**Results, run read-only on prod 2026-12-01** (via SSM and `psql` with `default_transaction_read_only=on`):
- **Q1 (B1):** 0 refund rows exist, so no bookings were double-refunded and no hand fix is needed.
- **Férias bookings:** 3 live, all INVOICED, €280.50 in total.
- **B2:** no live booking is missing its invoice, so no billing failure has happened yet.
- **Q2 (H3):** there are 0 Colónias enrolments in prod, so the V42 backfill will touch no rows.
- **Q3 (H2):** 2 active EEs have no athlete and no club enrolment. One has a camp booking; the other has nothing at all, which may be an older leftover.

### Could not verify (and why)
- **Signed-in admin, coach and parent pages; real emails; ifthenpay; S3 in prod:** this pass was read-only with no live session, and no prod access was used. Planned: a local walk-through after the fixes (memory: `futsal-spec-plan` notes on walking signed-in pages locally), plus the e2e `ferias.spec.ts`.
- **Prod data impact:** checked on 2026-12-01; see the results above.
- **No tests were run.** B1, H7 and M1 would each be confirmed by writing the failing test first in the fix phase.

---

## Phase 3 — Reuse (follow `components/ui`, `components/form`, `features/admin/shared`)
| Shared piece | Replaces | Why share / not |
|---|---|---|
| `features/admin/shared/campEnrollmentList.ts` (`campEnrollmentListBase<T>()`) | Common columns, groups, status filter, search and sort in both `*.config.tsx` | Same rules. M18 gets fixed once here. Férias adds payment and athlete columns; Colónias adds school year. |
| `features/admin/shared/useCampAdminList` + `CampEnrollmentsContent` | Load, error, empty, open/close, bulk delete and refresh in both admin pages | Same behaviour. M19 is fixed once. |
| `features/admin/shared/ParentDetailSection` | The identical parent sections in both detail pages | Identical. |
| Shared `SummaryRow` (or the existing `ReviewPanel`) + `TextAreaField` | 3 copies: `StepFeriasSummary`, `StepColoniasSummary`, `FeriasPaymentPreview` | Identical markup. |
| `components/ui/CourtLines` | `features/ferias-desportivas/components/CourtLines.tsx` | Duplicate; add a `className`. |
| `components/ui/Alert` | Inline `<p role="alert">` copies | Existing component. |
| Drop the Colónias `StepChildType`/`StepParentInfo` wrappers | Pass `pt.colonias.stepChildType` directly | Thin wrappers. |
| BE: a cancel → invoice-adjust/refund helper | Férias `FeriasBillingService.giveBack` vs Colónias nothing (H4) | Same money rule ("unpaid line reduced, paid → refund owed"). Share only the invoice-adjust part: Férias refund maths is per booking and per delta, Colónias is whole-place. |

**Keep separate (different rules):** both `StepChildInfo` (NIF/athlete match/age/educator vs school year), the create-enrolment forms (parent from BE vs FE; share only `AthleteTypeahead`/`ParentTypeahead`/`FormError`), the waitlist models (offers vs FIFO), pricing. Edition forms: share only `EditionBasicsFields` if the capacity/waitlist layout can be aligned; otherwise leave them.

Every new shared component gets its own Vitest test. Pages only compose.

---

## Phase 4 — Fix batches (each commit = one concern and builds; local tests before push; no deploy)
Migrations start at **V41**.

1. **PR A — `fix/ferias-money`** (BE, urgent: live bookings): B1 (+V41 refund source), B2, M1, M2, M3, M4, H1-backend (linked flag, same booking pick, link validation), H7, M5, M6, L1, L4.
2. **PR B — `fix/camps-ee-and-colonias-billing`** (BE): H2, H3 (+backfill), H4 (after the refund-model decision), M7, M8–M14, L2, L5, L6, L8, L9, Colónias waitlist email + email copy (M23 BE part).
3. **PR C — `fix/camps-frontend`**: H1-FE, H5, H6, M15–M25, L10–L26 (lows only where they touch files already open).
4. **PR D — `refactor/camps-shared-ui`**: the reuse table. It goes after PR C, so the fixes aren't mixed with moves.

Each PR comes with the test listed per finding. L3 and L7 are deferred and noted in the report.

## Verification
- **Backend:** `./gradlew test` with the IntelliJ JBR JDK, kotlin daemon off (memory: local-backend-build-jdk). New tests per finding; B1, H7 and M1 are written failing first.
- **Frontend:** `npm run lint && npm run test` (plus typecheck).
- **e2e:** `ferias.spec.ts` locally, then walk the signed-in admin and parent pages locally for both features:
  - linking siblings (pre-ticked);
  - the EE list without camp-only parents;
  - Colónias cancel → invoice;
  - attendance export;
  - poster delete.
- **Prod read-only queries** for the user to run before deploying PR A/B (refunds duplicated, Colónias PENDING with a line, camp-only parents).

---

## Fix status (2026-12-01)
Not merged or deployed yet. Merge in order (each PR is stacked on the one before) and retarget each to `main` after its base merges.

| PR | Branch | Contents |
|---|---|---|
| [#12](https://github.com/nunogmesquita/adcca/pull/12) | `fix/ferias-money` | This report; V41 `camp_refunds`; B1, B2 (email, bell, "Faturar novamente"); M1–M6; H1 (backend and the "Ligar irmãos" dialog); H7; L1; L4 |
| [#13](https://github.com/nunogmesquita/adcca/pull/13) | `fix/camps-ee-and-colonias-billing` | H2 (camp-only EEs, with a filter); H3 + V42; H4; shared refunds panel and bell; M7–M14; V43 (reactivated EE); Colónias emails; L5; L6; L8 |
| [#14](https://github.com/nunogmesquita/adcca/pull/14) | `fix/camps-frontend` | H5; H6; M15–M25; L10–L26 where touched |
| [#17](https://github.com/nunogmesquita/adcca/pull/17) | `refactor/camps-shared-ui` | Shared camp status grouping and filter; `SummaryRow`; `ParentDetailSection`; `Alert` in place of inline error paragraphs |

**Changes from the plan:**
- **H2:** camp-only EEs stay in EE *search*, marked `campOnly`. Search feeds the athlete-creation picker and the Colónias form, so hiding them there would lead to duplicate EEs.
- **M13:** the reactivated-EE bell item is informative, like "EE arquivado", rather than counted in the badge.

**Deferred:**
- **L2:** an edition auto-closed when full doesn't reopen. Fixing this needs a "closed because full" flag so it never reopens an edition the admin closed.
- **L3:** re-offer after a partial answer.
- **L7:** `@Version`.
- **Reuse items:** `useCampAdminList` and `CampEnrollmentsContent`, `EditionBasicsFields`, and the `CourtLines` merge (the two drawings differ, so merging changes the poster's look).
- **Also kept:** the Colónias `StepChildType` and `StepParentInfo` wrappers stay as they are (a few lines each).

**Still not checked live:** signed-in pages, real emails, ifthenpay, S3 and e2e.
