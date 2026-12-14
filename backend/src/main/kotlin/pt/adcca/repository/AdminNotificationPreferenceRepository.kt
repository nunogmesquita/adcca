package pt.adcca.repository

import org.springframework.data.jpa.repository.JpaRepository
import pt.adcca.model.AdminNotificationKind
import pt.adcca.model.AdminNotificationPreference

interface AdminNotificationPreferenceRepository : JpaRepository<AdminNotificationPreference, AdminNotificationKind>
