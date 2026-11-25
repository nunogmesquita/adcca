package pt.adcca.config

import org.slf4j.MDC
import org.springframework.beans.factory.annotation.Value
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.core.task.SyncTaskExecutor
import org.springframework.core.task.TaskDecorator
import org.springframework.core.task.TaskExecutor
import org.springframework.scheduling.annotation.EnableAsync
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor

/**
 * Work that follows a commit and talks to the outside (SES emails, catch-up invoices with their
 * ifthenpay references and PDFs) runs on its own small pool. Run inline, it kept the request's
 * database connection while waiting on those services, and a handful of enrolments at once could
 * drain the 10-connection pool. Tests run it inline (app.async.enabled=false) to stay deterministic.
 */
@Configuration
@EnableAsync
class AsyncConfiguration {

    @Bean(AFTER_COMMIT_EXECUTOR)
    fun afterCommitExecutor(@Value($$"${app.async.enabled:true}") enabled: Boolean): TaskExecutor {
        if (!enabled) return SyncTaskExecutor()
        return ThreadPoolTaskExecutor().apply {
            corePoolSize = 2
            maxPoolSize = MAX_THREADS
            queueCapacity = QUEUE_CAPACITY
            setThreadNamePrefix("after-commit-")
            setTaskDecorator(keepFlowId)
            // A deploy stops the container: let queued emails go out first.
            setWaitForTasksToCompleteOnShutdown(true)
            setAwaitTerminationSeconds(SHUTDOWN_WAIT_SECONDS)
            initialize()
        }
    }

    /** Carries the request's flowId into the log lines of the work it hands over. */
    private val keepFlowId = TaskDecorator { task ->
        val context = MDC.getCopyOfContextMap()
        Runnable {
            if (context != null) MDC.setContextMap(context)
            try {
                task.run()
            } finally {
                MDC.clear()
            }
        }
    }

    companion object {
        const val AFTER_COMMIT_EXECUTOR = "afterCommitExecutor"
        private const val MAX_THREADS = 4
        private const val QUEUE_CAPACITY = 1000
        private const val SHUTDOWN_WAIT_SECONDS = 30
    }
}
