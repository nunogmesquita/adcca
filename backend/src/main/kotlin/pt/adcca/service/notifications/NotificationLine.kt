package pt.adcca.service.notifications

/** One pending item in the notification email: [key] tells it apart within its kind; [path] opens it. */
data class NotificationLine(val key: String, val text: String, val path: String)
