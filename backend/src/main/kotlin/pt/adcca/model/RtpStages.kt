package pt.adcca.model

/**
 * The return-to-play scale, from the spec's synthesis of the Bern consensus and the control-chaos
 * continuum: 0 out, 1 rehab off court, 2-4 rising control-chaos, 5 capped training, 6 full training,
 * 7 available for games.
 */
object RtpStages {
    const val MAX = 7

    /** From here a concussion needs the doctor: the protocol's steps 4 to 6 and match selection. */
    const val CONTACT = 4

    /** From here the player trains with the group, capped at first. */
    const val TRAINING = 5

    const val MATCH = 7
}
