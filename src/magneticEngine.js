
import { magvar } from 'magvar'

export const MAGNETIC_MODEL = 'WMM2025'

export function normalizeHeading(heading) {
    if (!Number.isFinite(heading)) return null

    return ((heading % 360) + 360) % 360
}

export function getMagneticDeclination(
    location,
    date = new Date(),
    altitudeKm = 0
) {
    const latitude = location?.latitude
    const longitude = location?.longitude

    if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        Math.abs(latitude) > 90 ||
        Math.abs(longitude) > 180 ||
        !Number.isFinite(altitudeKm)
    ) {
        return null
    }

    if (
        !(date instanceof Date) ||
        !Number.isFinite(date.getTime()) ||
        date.getUTCFullYear() < 2025 ||
        date.getUTCFullYear() >= 2030
    ) {
        return null
    }

    try {
        const declination = magvar(
            latitude,
            longitude,
            altitudeKm,
            date
        )

        return Number.isFinite(declination)
            ? declination
            : null
    } catch (error) {
        console.error(
            'Magnetic declination calculation failed:',
            error
        )

        return null
    }
}

export function magneticToTrueHeading(
    magneticHeading,
    declination
) {
    if (
        !Number.isFinite(magneticHeading) ||
        !Number.isFinite(declination)
    ) {
        return null
    }

    return normalizeHeading(
        magneticHeading + declination
    )
}
