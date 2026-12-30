
const DEG_TO_RAD = Math.PI / 180

export function projectSkyPoint({
    azimuth,
    elevation,
    centerX = 0,
    centerY = 0,
    radius = 1
} = {}) {
    if (
        ![elevation, centerX, centerY, radius]
            .every(Number.isFinite)
    ) {
        return null
    }

    if (
        elevation < 0 ||
        elevation > 90 ||
        radius <= 0
    ) {
        return null
    }

    // The zenith has no unique azimuth.
    if (elevation === 90) {
        return {
            x: centerX,
            y: centerY
        }
    }

    if (!Number.isFinite(azimuth)) {
        return null
    }

    const normalizedAzimuth =
        ((azimuth % 360) + 360) % 360

    const angle = normalizedAzimuth * DEG_TO_RAD

    const distance =
        radius * (90 - elevation) / 90

    return {
        x: centerX + distance * Math.sin(angle),
        y: centerY - distance * Math.cos(angle)
    }
}
