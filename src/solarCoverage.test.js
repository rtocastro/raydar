
import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
    solarPositionToVector,
    calculateSolarPathCoverage,
    calculateSeasonalSolarCoverage
} from './solarCoverage.js'

function approximately(actual, expected, tolerance = 0.000001) {
    assert.ok(
        Math.abs(actual - expected) <= tolerance,
        `Expected ${expected}, received ${actual}`
    )
}

function createNorthScan() {
    return {
        imageOrientation: {
            geographicBasis: {
                forward: { x: 0, y: 1, z: 0 },
                up: { x: 0, y: 0, z: 1 },
                right: { x: 1, y: 0, z: 0 }
            }
        },
        cameraIntrinsics: {
            horizontalFov: 90,
            verticalFov: 90
        }
    }
}

const north = { azimuth: 0, elevation: 0 }
const east = { azimuth: 90, elevation: 0 }
const south = { azimuth: 180, elevation: 0 }
const west = { azimuth: 270, elevation: 0 }

// Geographic vector conversion

test('north horizon vector', () => {
    const vector = solarPositionToVector(north)
    approximately(vector.x, 0)
    approximately(vector.y, 1)
    approximately(vector.z, 0)
})

test('east horizon vector', () => {
    const vector = solarPositionToVector(east)
    approximately(vector.x, 1)
    approximately(vector.y, 0)
    approximately(vector.z, 0)
})

test('south horizon vector', () => {
    const vector = solarPositionToVector(south)
    approximately(vector.x, 0)
    approximately(vector.y, -1)
    approximately(vector.z, 0)
})

test('west horizon vector', () => {
    const vector = solarPositionToVector(west)
    approximately(vector.x, -1)
    approximately(vector.y, 0)
    approximately(vector.z, 0)
})

test('zenith vector', () => {
    const vector = solarPositionToVector({
        azimuth: 0,
        elevation: 90
    })

    approximately(vector.x, 0)
    approximately(vector.y, 0)
    approximately(vector.z, 1)
})

test('45 degree elevation vector', () => {
    const vector = solarPositionToVector({
        azimuth: 0,
        elevation: 45
    })

    approximately(vector.x, 0)
    approximately(vector.y, Math.SQRT1_2)
    approximately(vector.z, Math.SQRT1_2)
})

test('converted vector has unit length', () => {
    const vector = solarPositionToVector({
        azimuth: 137,
        elevation: 32
    })

    approximately(
        Math.hypot(vector.x, vector.y, vector.z),
        1
    )
})

test('azimuth wraps around 360 degrees', () => {
    const vector = solarPositionToVector({
        azimuth: 360,
        elevation: 0
    })

    approximately(vector.x, 0)
    approximately(vector.y, 1)
})

test('reject below-horizon position', () => {
    assert.equal(
        solarPositionToVector({
            azimuth: 180,
            elevation: -10
        }),
        null
    )
})

test('reject elevation above 90 degrees', () => {
    assert.equal(
        solarPositionToVector({
            azimuth: 180,
            elevation: 100
        }),
        null
    )
})

test('reject invalid azimuth', () => {
    assert.equal(
        solarPositionToVector({
            azimuth: NaN,
            elevation: 30
        }),
        null
    )
})

test('reject missing coordinates', () => {
    assert.equal(solarPositionToVector(), null)
})

// Solar path coverage

test('no scans produces zero coverage', () => {
    const result = calculateSolarPathCoverage(
        [north, east, south, west],
        []
    )

    assert.equal(result.coveragePercentage, 0)
    assert.equal(result.remainingPercentage, 100)
    assert.equal(result.coveredPoints, 0)
    assert.equal(result.uncoveredPoints, 4)
})

test('one covered position produces full coverage', () => {
    const result = calculateSolarPathCoverage(
        [north],
        [createNorthScan()]
    )

    assert.equal(result.coveragePercentage, 100)
    assert.equal(result.remainingPercentage, 0)
})

test('one of four positions produces 25 percent', () => {
    const result = calculateSolarPathCoverage(
        [north, east, south, west],
        [createNorthScan()]
    )

    assert.equal(result.totalPoints, 4)
    assert.equal(result.coveredPoints, 1)
    assert.equal(result.uncoveredPoints, 3)
    assert.equal(result.coveragePercentage, 25)
    assert.equal(result.remainingPercentage, 75)
})

test('duplicate scans do not inflate coverage', () => {
    const scan = createNorthScan()

    const result = calculateSolarPathCoverage(
        [north, east, south, west],
        [scan, scan, scan]
    )

    assert.equal(result.coveragePercentage, 25)
    assert.equal(result.coveredPoints, 1)
})

test('position behind camera is not covered', () => {
    const result = calculateSolarPathCoverage(
        [south],
        [createNorthScan()]
    )

    assert.equal(result.coveragePercentage, 0)
})

test('elevated position inside camera is covered', () => {
    const result = calculateSolarPathCoverage(
        [{ azimuth: 0, elevation: 30 }],
        [createNorthScan()]
    )

    assert.equal(result.coveragePercentage, 100)
})

test('position above camera field of view is uncovered', () => {
    const result = calculateSolarPathCoverage(
        [{ azimuth: 0, elevation: 60 }],
        [createNorthScan()]
    )

    assert.equal(result.coveragePercentage, 0)
})

test('position outside horizontal field of view is uncovered', () => {
    const result = calculateSolarPathCoverage(
        [{ azimuth: 60, elevation: 10 }],
        [createNorthScan()]
    )

    assert.equal(result.coveragePercentage, 0)
})

test('coverage status is preserved for each position', () => {
    const result = calculateSolarPathCoverage(
        [north, east],
        [createNorthScan()]
    )

    assert.equal(result.points[0].covered, true)
    assert.equal(result.points[1].covered, false)
})

test('original solar position metadata is preserved', () => {
    const timestamp = '2026-06-21T20:00:00.000Z'

    const result = calculateSolarPathCoverage(
        [{ ...north, timestamp }],
        [createNorthScan()]
    )

    assert.equal(result.points[0].timestamp, timestamp)
})

test('invalid scans are excluded', () => {
    const result = calculateSolarPathCoverage(
        [north],
        [null, {}, createNorthScan()]
    )

    assert.equal(result.totalScans, 3)
    assert.equal(result.compatibleScans, 1)
    assert.equal(result.coveragePercentage, 100)
})

test('invalid solar positions are excluded', () => {
    const result = calculateSolarPathCoverage(
        [
            north,
            null,
            {},
            { azimuth: 180, elevation: -5 }
        ],
        [createNorthScan()]
    )

    assert.equal(result.totalPoints, 1)
    assert.equal(result.coveragePercentage, 100)
})

test('empty solar path returns unavailable coverage', () => {
    const result = calculateSolarPathCoverage(
        [],
        [createNorthScan()]
    )

    assert.equal(result.totalPoints, 0)
    assert.equal(result.coveragePercentage, null)
    assert.equal(result.remainingPercentage, null)
})

test('invalid points collection is rejected', () => {
    assert.equal(
        calculateSolarPathCoverage(null, []),
        null
    )
})

test('invalid scans collection is rejected', () => {
    assert.equal(
        calculateSolarPathCoverage([], null),
        null
    )
})

test('coverage remains explicitly unverified', () => {
    const result = calculateSolarPathCoverage(
        [north],
        [createNorthScan()]
    )

    assert.equal(result.verified, false)
    assert.equal(result.method, 'sampled-solar-path')
})


// Seasonal solar coverage

function createSeason(id, points) {
    return {
        id,
        label: id,
        color: '#e99b19',
        points
    }
}

test('seasonal coverage preserves individual seasons', () => {
    const paths = [
        createSeason('march', [north]),
        createSeason('june', [north, east]),
        createSeason('september', [north, south]),
        createSeason('december', [south])
    ]

    const result = calculateSeasonalSolarCoverage(
        paths,
        [createNorthScan()]
    )

    assert.equal(result.seasons.length, 4)
    assert.equal(result.seasons[0].coveragePercentage, 100)
    assert.equal(result.seasons[1].coveragePercentage, 50)
    assert.equal(result.seasons[2].coveragePercentage, 50)
    assert.equal(result.seasons[3].coveragePercentage, 0)
})

test('seasonal coverage uses time-weighted samples', () => {
    const paths = [
        createSeason('summer', [north, north, north]),
        createSeason('winter', [south])
    ]

    const result = calculateSeasonalSolarCoverage(
        paths,
        [createNorthScan()]
    )

    assert.equal(result.totalPoints, 4)
    assert.equal(result.coveredPoints, 3)
    assert.equal(result.coveragePercentage, 75)
})

test('seasonal uncovered points are calculated correctly', () => {
    const result = calculateSeasonalSolarCoverage(
        [
            createSeason('summer', [north, east]),
            createSeason('winter', [south, west])
        ],
        [createNorthScan()]
    )

    assert.equal(result.totalPoints, 4)
    assert.equal(result.coveredPoints, 1)
    assert.equal(result.uncoveredPoints, 3)
    assert.equal(result.remainingPercentage, 75)
})

test('seasonal coverage without scans is zero', () => {
    const result = calculateSeasonalSolarCoverage(
        [
            createSeason('summer', [north, east]),
            createSeason('winter', [south])
        ],
        []
    )

    assert.equal(result.coveragePercentage, 0)
    assert.equal(result.remainingPercentage, 100)
})

test('fully covered seasons produce 100 percent', () => {
    const result = calculateSeasonalSolarCoverage(
        [
            createSeason('summer', [north]),
            createSeason('winter', [north])
        ],
        [createNorthScan()]
    )

    assert.equal(result.coveragePercentage, 100)
    assert.equal(result.remainingPercentage, 0)
})

test('duplicate scans do not inflate seasonal coverage', () => {
    const scan = createNorthScan()

    const result = calculateSeasonalSolarCoverage(
        [createSeason('summer', [north, east])],
        [scan, scan, scan]
    )

    assert.equal(result.coveragePercentage, 50)
})

test('polar night does not reduce overall coverage', () => {
    const result = calculateSeasonalSolarCoverage(
        [
            createSeason('summer', [north]),
            createSeason('winter', [])
        ],
        [createNorthScan()]
    )

    assert.equal(result.coveragePercentage, 100)
    assert.equal(result.seasons[1].totalPoints, 0)
    assert.equal(result.seasons[1].coveragePercentage, null)
})

test('all empty seasonal paths return unavailable coverage', () => {
    const result = calculateSeasonalSolarCoverage(
        [
            createSeason('summer', []),
            createSeason('winter', [])
        ],
        [createNorthScan()]
    )

    assert.equal(result.totalPoints, 0)
    assert.equal(result.coveragePercentage, null)
    assert.equal(result.remainingPercentage, null)
})

test('empty seasonal collection returns unavailable coverage', () => {
    const result = calculateSeasonalSolarCoverage([], [])

    assert.equal(result.seasons.length, 0)
    assert.equal(result.coveragePercentage, null)
})

test('invalid seasonal paths are skipped', () => {
    const result = calculateSeasonalSolarCoverage(
        [
            null,
            {},
            { points: null },
            createSeason('summer', [north])
        ],
        [createNorthScan()]
    )

    assert.equal(result.seasons.length, 1)
    assert.equal(result.coveragePercentage, 100)
})

test('invalid positions do not affect seasonal weighting', () => {
    const result = calculateSeasonalSolarCoverage(
        [
            createSeason('summer', [north, null, {}]),
            createSeason('winter', [south])
        ],
        [createNorthScan()]
    )

    assert.equal(result.totalPoints, 2)
    assert.equal(result.coveragePercentage, 50)
})

test('seasonal metadata is preserved', () => {
    const path = {
        id: 'june-solstice',
        label: 'June solstice',
        color: '#e99b19',
        date: '2026-06-21T12:00:00.000Z',
        points: [north]
    }

    const result = calculateSeasonalSolarCoverage(
        [path],
        [createNorthScan()]
    )

    const season = result.seasons[0]

    assert.equal(season.id, path.id)
    assert.equal(season.label, path.label)
    assert.equal(season.color, path.color)
    assert.equal(season.date, path.date)
    assert.equal(season.points[0].covered, true)
})

test('invalid seasonal collection is rejected', () => {
    assert.equal(
        calculateSeasonalSolarCoverage(null, []),
        null
    )
})

test('invalid scan collection is rejected for seasons', () => {
    assert.equal(
        calculateSeasonalSolarCoverage([], null),
        null
    )
})

test('seasonal coverage remains explicitly unverified', () => {
    const result = calculateSeasonalSolarCoverage(
        [createSeason('summer', [north])],
        [createNorthScan()]
    )

    assert.equal(result.verified, false)
    assert.equal(
        result.method,
        'sampled-seasonal-solar-paths'
    )
})
