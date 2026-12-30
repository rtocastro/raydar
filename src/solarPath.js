import * as SunCalc from 'suncalc'

function normalizeDegrees(degrees) {
    return ((degrees % 360) + 360) % 360
}

export function getSolarPosition({
    date,
    latitude,
    longitude
} = {}) {
    if (
        !(date instanceof Date) ||
        !Number.isFinite(date.getTime()) ||
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        Math.abs(latitude) > 90 ||
        Math.abs(longitude) > 180
    ) {
        return null
    }

    const position = SunCalc.getPosition(
        date,
        latitude,
        longitude
    )

    const azimuth = normalizeDegrees(
        position.azimuth
    )

    const elevation = position.altitude

    return {
        timestamp: date.toISOString(),
        azimuth,
        elevation,
        aboveHorizon: elevation >= 0
    }
}

export function getSolarPath({
    date,
    latitude,
    longitude,
    intervalMinutes = 5
} = {}) {
    if (
        !(date instanceof Date) ||
        !Number.isFinite(date.getTime()) ||
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        Math.abs(latitude) > 90 ||
        Math.abs(longitude) > 180 ||
        !Number.isInteger(intervalMinutes) ||
        intervalMinutes < 1 ||
        intervalMinutes > 60
    ) {
        return null
    }

    // Approximate local solar noon using longitude.
    const solarNoon = Date.UTC(
        date.getUTCFullYear(),
        date.getUTCMonth(),
        date.getUTCDate(),
        12
    ) - longitude / 360 * 86400000

    const start = solarNoon - 43200000
    const end = solarNoon + 43200000
    const step = intervalMinutes * 60000

    const points = []

    for (let time = start; time <= end; time += step) {
        const position = getSolarPosition({
            date: new Date(time),
            latitude,
            longitude
        })

        if (position?.aboveHorizon) {
            points.push(position)
        }
    }

    return points
}

export function getSeasonalSolarPaths({
    latitude,
    longitude,
    year = new Date().getUTCFullYear(),
    intervalMinutes = 5
} = {}) {
    if (
        !Number.isInteger(year) ||
        year < 1900 ||
        year > 2100
    ) {
        return null
    }

    const seasons = [
        {
            id: 'march-equinox',
            label: 'March equinox',
            month: 2,
            day: 20,
            color: '#df7838'
        },
        {
            id: 'june-solstice',
            label: 'June solstice',
            month: 5,
            day: 21,
            color: '#e99b19'
        },
        {
            id: 'september-equinox',
            label: 'September equinox',
            month: 8,
            day: 22,
            color: '#a66b38'
        },
        {
            id: 'december-solstice',
            label: 'December solstice',
            month: 11,
            day: 21,
            color: '#5284c9'
        }
    ]

    const paths = seasons.map(season => {
        const date = new Date(Date.UTC(
            year,
            season.month,
            season.day,
            12
        ))

        const points = getSolarPath({
            date,
            latitude,
            longitude,
            intervalMinutes
        })

        return {
            id: season.id,
            label: season.label,
            color: season.color,
            date: date.toISOString(),
            points
        }
    })

    if (paths.some(path => path.points === null)) {
        return null
    }

    return paths
}
