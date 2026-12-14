package pt.adcca.service.notifications

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.model.AdminNotificationKind
import pt.adcca.model.AdminNotificationPreference
import pt.adcca.repository.AdminNotificationPreferenceRepository

/** The admin's choice, per kind, of bell and email. A kind never set is in the bell and not emailed. */
@Service
class AdminNotificationPreferenceService(
    private val repository: AdminNotificationPreferenceRepository,
) {

    /** Every kind, in the bell's order, with its saved choice or the default. */
    @Transactional(readOnly = true)
    fun all(): List<AdminNotificationPreference> {
        val saved = repository.findAll().associateBy { it.kind }
        return AdminNotificationKind.entries.map { saved[it] ?: AdminNotificationPreference(it) }
    }

    fun hiddenFromBell(): Set<AdminNotificationKind> = all().filterNot { it.inBell }.map { it.kind }.toSet()

    fun emailed(): Set<AdminNotificationKind> = all().filter { it.byEmail }.map { it.kind }.toSet()

    @Transactional
    fun save(choices: List<AdminNotificationPreference>): List<AdminNotificationPreference> {
        repository.saveAll(choices)
        return all()
    }
}
