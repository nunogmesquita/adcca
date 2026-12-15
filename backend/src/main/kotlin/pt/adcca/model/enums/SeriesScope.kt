package pt.adcca.model.enums

/** Which events of a weekly series a change or a removal reaches. */
enum class SeriesScope {
    /** Only the event picked. */
    ONE,

    /** The event picked and every later one of its series. */
    FOLLOWING,
}
