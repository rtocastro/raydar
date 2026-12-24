import { normalizeDegrees } from './cameraGeometry.js'

export function getNorthOffset(
    alpha,
    trueHeading
) {
    if (
        !Number.isFinite(alpha) ||
        !Number.isFinite(trueHeading)
    ) {
        return null
    }

    return normalizeDegrees(trueHeading + alpha)
}