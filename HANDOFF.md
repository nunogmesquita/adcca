# Handoff: fixes from the 2026-10-22 production test

The plan below was agreed in a grilling session; every decision in it was made by the user. Start from `main` (prod runs `d6d5ddbd`).
Ship it as **5 PRs, in this order**. Inside every PR, put one concern in each commit, and every commit must build.
Deploy all five together at the end, then check each item in production (see the memory "Manual deploy without Actions").

BE = `backend/src/main/kotlin/pt/adcca`, FE = `frontend/src`.

---

## Item 1: wrong address in emails. Already fixed, nothing to do

`1f06d0dc` (2026-10-20) fixed it, and `d6d5ddbd` is deployed. The emails the user saw were sent on 2026-10-19.
The address *text* still needs to be made the same everywhere; that work is in PR 5.

---

## PR 1: discounts (items 7 and 8)

### What we found
- The flag is named `isCoachChild` (DB column `is_coach_child`); `hasCoachSon` does not exist. Its discount label is `COACH_SON_DISCOUNT_KEY`.
- Both `hasSibling` and `isCoachChild` exist **only on `EnrollmentSubmission`** (BE/model/EnrollmentSubmission.kt:27-31).
  - Each new submission copies them from the previous one: `buildAddActivitySubmission` (EnrollmentService.kt:343) and renewal (EnrollmentService.kt:141).
  - After the copy nothing keeps them in step.
  - `FeeCalculationService.resolveDiscountContext` (281-292) reads them from ACTIVE enrollments only.
  - `AthleteService.kt:90-105` repeats the sibling logic inline.
- **Main bug:** a public enrollment always saves `isCoachChild = false` (EnrollmentService.kt:88). The parent's answer only ends up as text in `observations` (`withDiscountClaims`, 322-330).
- **Second bug:** `filterByCumulativeness` / `excludeNonCumulative` (FeeCalculationService.kt:181-210).
  - On a tie at 10% (`>=`), coach-child always loses.
  - The pairs are checked one by one, so a discount that was already excluded can still knock out another one.
- **Unexplained:** the user's test athlete (Maria Alice, enrolled in Ginástica and Dança Criativa) got **no discount at all**.
  - There was no multi-activity discount either, and each activity got its own payment note (2026/1 and 2026/2, 11.25 € each).
  - Find out why before changing anything. The working hypothesis is that each enrollment is billed on its own, so the other activity isn't seen.

### What to do
1. **Sibling flag:** stop storing `hasSibling`. Compute it from `athlete.siblings` not being empty, or from the same parent having more than one athlete.
   - Put that in one shared helper, used by billing, `AthleteService` and the DTOs.
   - Drop the column, or stop writing it, in a migration.
2. **Coach-child moves to the PARENT.**
   - The parent qualifies when an admin has set the flag, **or** when the parent matches an **active** coach by NIF or email.
   - A migration copies any `true` from existing submissions onto the parent's admin flag.
   - When the matched coach becomes inactive, the automatic discount stops. A flag set by an admin stays until an admin removes it.
3. **Public form claim:** if the parent's coach-child claim matches no coach, create an admin review item ("pedido de desconto filho de treinador") that sets the parent flag in one click.
4. **Non-cumulative pairs.** The admin's per-pair switches stay; they live in Settings → Descontos → "Descontos cumulativos", and all three are off by default.
   - For a pair that is off, keep the larger discount.
   - On a tie, prefer coach-child, then siblings, then multi-activity.
   - A discount that is already excluded must not knock out another one.
   - Test every combination.
5. Only **future** bills change. Leave payment notes that were already issued alone; they have Multibanco references attached.
6. Update the admin UI to match: the enrollment form, the lists, and the parent page, which gets the coach-child flag.
   - FE files: CreateEnrollmentForm, EnrollmentForm, buildEnrollmentRequest, enrollments.config, EnrollmentHistorySection, and the public StepExtra.

---

## PR 2: equipment (items 2, 4 and 5)

### What we found
- Both emails receive a `List<String>` of `"name xN"`, built at EquipmentOrderService.kt:88 and :204.
  - The fragment that renders it is a plain `<ul>` (`templates/email/fragments.html:6-8`).
  - Each saved order line (`OrderItem`, BE/model/EquipmentOrder.kt:64-72) already holds size, `isKitItem` and `kitGroup`.
- **Price mismatch:** the backend bills `sum(item.price * qty)` (EquipmentOrderService.kt:66 and :167).
  - The frontend shows the kit-group price instead: `kitPrices`, from `EquipmentKitGroup.price`, at StepItemSelect.tsx:79-93 and StepOrderSummary.tsx.
- **Order page:** FE/features/equipment/steps/StepItemSelect.tsx.
  - Continue is gated by `canProceed` and `itemsWithSizeButNoQty` (lines 57-76). A sized item with quantity 0 blocks it.
  - `toggleKit` already clears size and quantity when a kit is unticked, so the user's bug has not been reproduced from the code yet.
  - Two suspects: a size chosen on an extra whose quantity is 0, and stale selections restored by `restoreState` (EquipmentOrderPage.tsx:71-78).
- **"Faturado":** `EquipmentOrder.paymentStatus` (`NOT_INVOICED` / `INVOICED` / `PAID`) is only ever set by hand.
  - Endpoints: `PUT .../orders/{id}/payment-status` and the bulk update.
  - Invoicing ignores it: `InvoiceGenerationService.addEquipmentOrders` (407-427) bills every order that isn't cancelled.

### What to do
1. **Emails:** pass structured lines to a new fragment showing name, size and quantity, with kit items grouped under "Kit <sport>". **No images.** Apply this to both the confirmation and the pickup email.
2. **Kit price:** when every item of a kit group is ordered, charge the kit-group price instead of the item sum, and store that price on the order.
   - Admin views, emails and the bill must then all match what the parent saw.
   - Existing orders billed with the old sum are test data; ignore them.
3. **Stepper:** build a reusable typed −/+ component in `components/form` or `components/ui`, with its own test. Use it for **extras only**, range 0–10.
   - Kit items stay at one each; ordering two kits stays an admin edit.
4. **Quantity 0 means not selected** and its size is ignored. Unticking a kit must never block Continue.
   - **Reproduce the bug in Playwright first**, then fix it and add a test.
5. **Summary step:** more space between rows, and no line break inside prices (`whitespace-nowrap`).
6. **Automatic `paymentStatus`:**
   - Set `INVOICED` when monthly billing includes the order.
   - Set `PAID` when that bill is paid.
   - When the **bill** is cancelled and the order is still valid, set the order back to `NOT_INVOICED` so the next month bills it.
   - Cancelled orders are never billed (as today).
   - Remove the manual edit endpoints and the UI for it.
   - No backfill; only test orders exist.

---

## PR 3: payment note PDF (item 3)

Files: `backend/src/main/resources/receipt/payment-note-template.html`, filled by `PaymentNotePdfService.kt`, plus `PdfTemplateSupport.lineItemRows` (64-74) and `money()` (53).

- Money cells must never wrap: `white-space:nowrap`, and wider numeric columns.
- Use the Portuguese decimal comma everywhere on the note.
- Show the discount as a negative amount ("-1,25 €").
- Move the totals block (`table.summary`, template lines 276-298, which includes "Total a pagar") to the **right** edge of the page.
- Remove the amount from the "Opções de pagamento — X €" title (`paymentOptions()`, service line 90). **Keep** "Valor" inside the Multibanco box.

---

## PR 4: athlete teams (item 6)

The user confirmed the "Equipas" section on `/admin/atletas/:id` was empty or wrong.

- Today it fetches the teams of every sport in the athlete's ACTIVE enrollments and matches the athlete on the client (AthleteDetailPage.tsx:157-192).
- Add a backend endpoint that lists an athlete's teams. `TeamAthleteRepository.findByIdAthleteId` already exists. Return team, sport, season, shirt number and position.
- Use it in place of the client-side matching. The coach panel reuses this page (CoachApp.tsx:43), so check what coaches are allowed to see.

---

## PR 5: small changes (items 9, 10 and 12)

- **Item 9:** remove `admin.coaches.staged.hint` (FE/i18n/pt.ts:1342) and its use in `StagedDocuments.tsx:43`.
- **Item 10:** on `/admin/equipa-tecnica`, add TPTD, UEFA licence and criminal record to the "Documentos" bulk-download menu, one entry per type, admin only.
  - The allowed types are hard-coded to `"PHOTO" | "CITIZEN_CARD"` in `CoachesPage.tsx:21-22` and `documentUrlHelpers.ts:13-25`.
  - Zipping happens in the browser (`BulkDocumentDownloadDialog.tsx`, `utils/documentDownload.ts`).
  - Coaches without the document must be handled; licence documents only exist for licensed coaches.
- **Item 12:** use one address everywhere: **"Rua do Instituto Nun'Alvres, 54, Caldas da Saúde, 4780-035 Areias"**.
  - Places to change: `application.yaml:50`, the fallback text in `templates/email/layout.html:39`, `frontend/src/i18n/pt.ts:348`, and the test fixtures (EmailTestSupport, ReceiptPdfServiceTest, PaymentNotePdfServiceTest).

---

## Reminders
- Local backend build: use the IntelliJ JBR with the Kotlin daemon off; the shell JDK is 17. See the memory "Local backend build JDK".
- Frontend: shared typed components go in `components/ui` or `components/form`, pages only compose them, and each component gets its own test.
- The memory file `prod-test-fixes-2026-10-22.md` holds the same decisions.
