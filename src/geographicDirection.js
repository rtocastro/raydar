import { normalizeDegrees } from './cameraGeometry.js'

const DEG_TO_RAD = Math.PI / 180
const RAD_TO_DEG = 180 / Math.PI

export function rotateVectorToGeographic(
    vector,
    northOffset
) {
    if (
        !vector ||
        ![vector.x, vector.y, vector.z, northOffset]
            .every(Number.isFinite)
    ) {
        return null
    }

    const angle = northOffset * DEG_TO_RAD

    return {
        x: vector.x * Math.cos(angle) +
           vector.y * Math.sin(angle),

        y: -vector.x * Math.sin(angle) +
           vector.y * Math.cos(angle),

        z: vector.z
    }
}

export function getGeographicAngles(vector) {
    if (
        !vector ||
        ![vector.x, vector.y, vector.z]
            .every(Number.isFinite)
    ) {
        return null
    }

    const horizontal = Math.hypot(vector.x, vector.y)

    if (Math.hypot(horizontal, vector.z) < 1e-8) {
        return null
    }

    const azimuth = horizontal < 1e-8
        ? null
        : normalizeDegrees(
            Math.atan2(vector.x, vector.y) * RAD_TO_DEG
        )

    const elevation =
        Math.atan2(vector.z, horizontal) * RAD_TO_DEG

    return {
        azimuth,
        elevation
    }
}