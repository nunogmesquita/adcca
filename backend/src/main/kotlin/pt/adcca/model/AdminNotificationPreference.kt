package pt.adcca.model

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Id
import jakarta.persistence.Table

/** Whether the bell shows a kind of notification, and whether the club gets an email for it. */
@Entity
@Table(name = "admin_notification_preferences")
class AdminNotificationPreference(
    @Id
    @Enumerated(EnumType.STRING)
    @Column(length = 40)
    var kind: AdminNotificationKind,

    @Column(name = "in_bell", nullable = false)
    var inBell: Boolean = true,

    @Column(name = "by_email", nullable = false)
    var byEmail: Boolean = false,
)
