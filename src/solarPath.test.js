
import test from 'node:test'
import assert from 'node:assert/strict'

import {
    getSolarPosition,
    getSolarPath,
    getSeasonalSolarPaths
} from './solarPath.js'

const LA = {
    latitude: 34.0522,
    longitude: -118.2437
}

function createDate(month, day) {
    return new Date(Date.UTC(2026, month - 1, day, 12))
}

function getPath(month, day, location = LA) {
    return getSolarPath({
        ...location,
        date: createDate(month, day)
    })
}

function maximumElevation(path) {
    return Math.max(...path.map(point => point.elevation))
}

function near(actual, expected, tolerance) {
    assert.ok(
        Math.abs(actual - expected) <= tolerance,
        `Expected ${expected}, received ${actual}`
    )
}

test('Valid solar position is returned', () => {
    const position = getSolarPosition({
        ...LA,
        date: createDate(6, 21)
    })

    assert.ok(position)
    assert.ok(Number.isFinite(position.azimuth))
    assert.ok(Number.isFinite(position.elevation))
})

test('Azimuth stays within geographic compass range', () => {
    const path = getPath(6, 21)

    assert.ok(path.every(point =>
        point.azimuth >= 0 && point.azimuth < 360
    ))
})

test('Solar elevation stays within physical limits', () => {
    const position = getSolarPosition({
        ...LA,
        date: createDate(6, 21)
    })

    assert.ok(position.elevation >= -90)
    assert.ok(position.elevation <= 90)
})

test('Solar position preserves timestamp', () => {
    const date = createDate(6, 21)

    const position = getSolarPosition({
        ...LA,
        date
    })

    assert.equal(position.timestamp, date.toISOString())
})

test('Solar path contains daylight positions', () => {
    assert.ok(getPath(6, 21).length > 0)
})

test('Below-horizon positions are excluded', () => {
    assert.ok(getPath(6, 21).every(point =>
        point.elevation >= 0 && point.aboveHorizon
    ))
})

test('Solar path timestamps are chronological', () => {
    const path = getPath(6, 21)

    for (let i = 1; i < path.length; i++) {
        assert.ok(
            Date.parse(path[i].timestamp) >
            Date.parse(path[i - 1].timestamp)
        )
    }
})

test('Default sampling interval is five minutes', () => {
    const path = getPath(6, 21)

    assert.equal(
        Date.parse(path[1].timestamp) -
        Date.parse(path[0].timestamp),
        5 * 60000
    )
})

test('Custom sampling interval is supported', () => {
    const path = getSolarPath({
        ...LA,
        date: createDate(6, 21),
        intervalMinutes: 15
    })

    assert.equal(
        Date.parse(path[1].timestamp) -
        Date.parse(path[0].timestamp),
        15 * 60000
    )
})

test('Finer sampling produces more points', () => {
    const fine = getSolarPath({
        ...LA,
        date: createDate(6, 21),
        intervalMinutes: 1
    })

    const coarse = getSolarPath({
        ...LA,
        date: createDate(6, 21),
        intervalMinutes: 15
    })

    assert.ok(fine.length > coarse.length)
})

test('Los Angeles June solar elevation is approximately 79 degrees', () => {
    near(maximumElevation(getPath(6, 21)), 79.4, 1)
})

test('Los Angeles March solar elevation is approximately 56 degrees', () => {
    near(maximumElevation(getPath(3, 20)), 55.95, 1)
})

test('Los Angeles September solar elevation is approximately 56 degrees', () => {
    near(maximumElevation(getPath(9, 22)), 55.95, 1)
})

test('Los Angeles December solar elevation is approximately 33 degrees', () => {
    near(maximumElevation(getPath(12, 21)), 32.5, 1)
})

test('June sun reaches higher elevation than December sun', () => {
    assert.ok(
        maximumElevation(getPath(6, 21)) >
        maximumElevation(getPath(12, 21))
    )
})

test('June daylight lasts longer than December daylight', () => {
    assert.ok(
        getPath(6, 21).length >
        getPath(12, 21).length
    )
})

test('June sunrise occurs northeast in Los Angeles', () => {
    const first = getPath(6, 21)[0]

    assert.ok(first.azimuth > 0 && first.azimuth < 90)
})

test('June sunset occurs northwest in Los Angeles', () => {
    const last = getPath(6, 21).at(-1)

    assert.ok(last.azimuth > 270 && last.azimuth < 360)
})

test('December sunrise occurs southeast in Los Angeles', () => {
    const first = getPath(12, 21)[0]

    assert.ok(first.azimuth > 90 && first.azimuth < 180)
})

test('December sunset occurs southwest in Los Angeles', () => {
    const last = getPath(12, 21).at(-1)

    assert.ok(last.azimuth > 180 && last.azimuth < 270)
})

test('March sunrise occurs approximately east', () => {
    near(getPath(3, 20)[0].azimuth, 90, 5)
})

test('March sunset occurs approximately west', () => {
    near(getPath(3, 20).at(-1).azimuth, 270, 5)
})

test('Los Angeles solar noon points approximately south', () => {
    const path = getPath(6, 21)

    const highest = path.reduce((a, b) =>
        a.elevation > b.elevation ? a : b
    )

    near(highest.azimuth, 180, 5)
})

test('Southern Hemisphere seasonal elevations are reversed', () => {
    const location = {
        latitude: -34.0522,
        longitude: 0
    }

    assert.ok(
        maximumElevation(getPath(12, 21, location)) >
        maximumElevation(getPath(6, 21, location))
    )
})

test('Southern Hemisphere December solar noon points north', () => {
    const path = getPath(12, 21, {
        latitude: -34.0522,
        longitude: 0
    })

    const highest = path.reduce((a, b) =>
        a.elevation > b.elevation ? a : b
    )

    const distanceFromNorth = Math.min(
        highest.azimuth,
        360 - highest.azimuth
    )

    assert.ok(distanceFromNorth < 5)
})

test('Equatorial equinox sun approaches zenith', () => {
    const path = getPath(3, 20, {
        latitude: 0,
        longitude: 0
    })

    assert.ok(maximumElevation(path) > 88)
})

test('Polar winter can produce no daylight positions', () => {
    const path = getPath(12, 21, {
        latitude: 80,
        longitude: 0
    })

    assert.deepEqual(path, [])
})

test('Polar summer can produce continuous daylight', () => {
    const path = getPath(6, 21, {
        latitude: 80,
        longitude: 0
    })

    assert.equal(path.length, 289)
})

test('Seasonal engine returns four representative paths', () => {
    const paths = getSeasonalSolarPaths({
        ...LA,
        year: 2026
    })

    assert.equal(paths.length, 4)

    assert.deepEqual(
        paths.map(path => path.id),
        [
            'march-equinox',
            'june-solstice',
            'september-equinox',
            'december-solstice'
        ]
    )
})

test('Seasonal paths contain labels and colors', () => {
    const paths = getSeasonalSolarPaths({
        ...LA,
        year: 2026
    })

    for (const path of paths) {
        assert.ok(path.label)
        assert.ok(path.color)
        assert.ok(path.points.length > 0)
    }
})

test('Reject invalid date', () => {
    assert.equal(getSolarPosition({
        ...LA,
        date: new Date('invalid')
    }), null)
})

test('Reject invalid latitude', () => {
    assert.equal(getSolarPath({
        ...LA,
        latitude: 91,
        date: createDate(6, 21)
    }), null)
})

test('Reject invalid longitude', () => {
    assert.equal(getSolarPath({
        ...LA,
        longitude: 181,
        date: createDate(6, 21)
    }), null)
})

test('Reject invalid sampling intervals', () => {
    for (const intervalMinutes of [0, -1, 1.5, 61, NaN]) {
        assert.equal(getSolarPath({
            ...LA,
            date: createDate(6, 21),
            intervalMinutes
        }), null)
    }
})

test('Reject invalid seasonal year', () => {
    assert.equal(getSeasonalSolarPaths({
        ...LA,
        year: 1800
    }), null)
})

test('Reject missing configuration', () => {
    assert.equal(getSolarPosition(), null)
    assert.equal(getSolarPath(), null)
    assert.equal(getSeasonalSolarPaths(), null)
})
