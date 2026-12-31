
import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
    getSolarRegion,
    identifySolarGaps
} from './solarGaps.js'

function point(azimuth, elevation, covered = false) {
    return { azimuth, elevation, covered }
}

function season(id, points) {
    return { id, points }
}

// Compass direction tests

const directions = [
    [0, 'N'],
    [45, 'NE'],
    [90, 'E'],
    [135, 'SE'],
    [180, 'S'],
    [225, 'SW'],
    [270, 'W'],
    [315, 'NW']
]

for (const [azimuth, direction] of directions) {
    test(`${direction} compass sector`, () => {
        const result = getSolarRegion({
            azimuth,
            elevation: 15
        })

        assert.equal(result.direction, direction)
        assert.equal(result.centerAzimuth, azimuth)
    })
}

test('north wraps around 360 degrees', () => {
    assert.equal(
        getSolarRegion(point(359, 15)).direction,
        'N'
    )
})

test('negative azimuth is normalized', () => {
    assert.equal(
        getSolarRegion(point(-90, 15)).direction,
        'W'
    )
})

test('azimuth above 360 is normalized', () => {
    assert.equal(
        getSolarRegion(point(450, 15)).direction,
        'E'
    )
})

test('compass sector boundary below 22.5 degrees', () => {
    assert.equal(
        getSolarRegion(point(22.49, 15)).direction,
        'N'
    )
})

test('compass sector boundary at 22.5 degrees', () => {
    assert.equal(
        getSolarRegion(point(22.5, 15)).direction,
        'NE'
    )
})

test('northwest to north boundary', () => {
    assert.equal(
        getSolarRegion(point(337.49, 15)).direction,
        'NW'
    )

    assert.equal(
        getSolarRegion(point(337.5, 15)).direction,
        'N'
    )
})

// Elevation band tests

test('horizon belongs to low elevation', () => {
    assert.equal(
        getSolarRegion(point(180, 0)).elevationBand,
        'low'
    )
})

test('elevation below 30 degrees belongs to low band', () => {
    assert.equal(
        getSolarRegion(point(180, 29.99)).elevationBand,
        'low'
    )
})

test('30 degrees belongs to mid elevation', () => {
    assert.equal(
        getSolarRegion(point(180, 30)).elevationBand,
        'mid'
    )
})

test('elevation below 60 degrees belongs to mid band', () => {
    assert.equal(
        getSolarRegion(point(180, 59.99)).elevationBand,
        'mid'
    )
})

test('60 degrees belongs to high elevation', () => {
    assert.equal(
        getSolarRegion(point(180, 60)).elevationBand,
        'high'
    )
})

test('zenith belongs to high elevation', () => {
    assert.equal(
        getSolarRegion(point(180, 90)).elevationBand,
        'high'
    )
})

test('region centers are correct', () => {
    const low = getSolarRegion(point(180, 10))
    const mid = getSolarRegion(point(180, 40))
    const high = getSolarRegion(point(180, 70))

    assert.equal(low.centerElevation, 15)
    assert.equal(mid.centerElevation, 45)
    assert.equal(high.centerElevation, 75)
})

test('region identifier combines direction and elevation', () => {
    assert.equal(
        getSolarRegion(point(135, 45)).id,
        'SE-mid'
    )
})

// Input validation

test('reject below-horizon elevation', () => {
    assert.equal(
        getSolarRegion(point(180, -1)),
        null
    )
})

test('reject elevation above zenith', () => {
    assert.equal(
        getSolarRegion(point(180, 91)),
        null
    )
})

test('reject invalid azimuth', () => {
    assert.equal(
        getSolarRegion(point(NaN, 30)),
        null
    )
})

test('reject invalid elevation', () => {
    assert.equal(
        getSolarRegion(point(180, NaN)),
        null
    )
})

test('reject missing coordinates', () => {
    assert.equal(getSolarRegion(), null)
})

// Gap identification tests

test('covered positions are excluded', () => {
    const result = identifySolarGaps({
        seasons: [
            season('summer', [
                point(180, 45, true),
                point(90, 15, false)
            ])
        ]
    })

    assert.equal(result.totalUncoveredPoints, 1)
    assert.equal(result.regions[0].id, 'E-low')
})

test('positions in the same region are grouped', () => {
    const result = identifySolarGaps({
        seasons: [
            season('summer', [
                point(175, 40),
                point(180, 45),
                point(185, 50)
            ])
        ]
    })

    assert.equal(result.regionCount, 1)
    assert.equal(result.regions[0].uncoveredPoints, 3)
})

test('different elevation bands remain separate', () => {
    const result = identifySolarGaps({
        seasons: [
            season('summer', [
                point(180, 15),
                point(180, 45),
                point(180, 75)
            ])
        ]
    })

    assert.equal(result.regionCount, 3)
})

test('regions are ranked by missing point count', () => {
    const result = identifySolarGaps({
        seasons: [
            season('summer', [
                point(90, 15),
                point(180, 40),
                point(180, 45),
                point(180, 50)
            ])
        ]
    })

    assert.equal(result.regions[0].id, 'S-mid')
    assert.equal(result.regions[0].uncoveredPoints, 3)
    assert.equal(result.regions[1].id, 'E-low')
})

test('largest gap matches the highest ranked region', () => {
    const result = identifySolarGaps({
        seasons: [
            season('summer', [
                point(180, 45),
                point(180, 50),
                point(90, 15)
            ])
        ]
    })

    assert.deepEqual(
        result.largestGap,
        result.regions[0]
    )
})

test('gap percentages are calculated correctly', () => {
    const result = identifySolarGaps({
        seasons: [
            season('summer', [
                point(180, 40),
                point(180, 45),
                point(180, 50),
                point(90, 15)
            ])
        ]
    })

    assert.equal(result.regions[0].gapPercentage, 75)
    assert.equal(result.regions[1].gapPercentage, 25)
})

test('seasonal counts are preserved', () => {
    const result = identifySolarGaps({
        seasons: [
            season('summer', [
                point(180, 40),
                point(180, 45)
            ]),
            season('winter', [
                point(180, 35)
            ])
        ]
    })

    assert.equal(result.regions[0].seasonalCounts.summer, 2)
    assert.equal(result.regions[0].seasonalCounts.winter, 1)
})

test('original solar coordinates are preserved', () => {
    const result = identifySolarGaps({
        seasons: [
            season('summer', [
                point(183.25, 42.75)
            ])
        ]
    })

    const savedPoint = result.regions[0].points[0]

    assert.equal(savedPoint.azimuth, 183.25)
    assert.equal(savedPoint.elevation, 42.75)
    assert.equal(savedPoint.seasonId, 'summer')
})

test('fully covered paths produce no gaps', () => {
    const result = identifySolarGaps({
        seasons: [
            season('summer', [
                point(180, 45, true)
            ])
        ]
    })

    assert.equal(result.totalUncoveredPoints, 0)
    assert.equal(result.regionCount, 0)
    assert.equal(result.largestGap, null)
})

test('empty seasonal collection produces no gaps', () => {
    const result = identifySolarGaps({
        seasons: []
    })

    assert.equal(result.totalUncoveredPoints, 0)
    assert.equal(result.regionCount, 0)
})

test('invalid positions are excluded', () => {
    const result = identifySolarGaps({
        seasons: [
            season('summer', [
                null,
                {},
                point(180, -10),
                point(180, 45)
            ])
        ]
    })

    assert.equal(result.totalUncoveredPoints, 1)
})

test('invalid seasons are skipped', () => {
    const result = identifySolarGaps({
        seasons: [
            null,
            {},
            season('summer', [
                point(180, 45)
            ])
        ]
    })

    assert.equal(result.totalUncoveredPoints, 1)
})

test('invalid seasonal coverage is rejected', () => {
    assert.equal(identifySolarGaps(null), null)
    assert.equal(identifySolarGaps({}), null)
})

test('gap analysis remains explicitly unverified', () => {
    const result = identifySolarGaps({
        seasons: []
    })

    assert.equal(result.verified, false)
    assert.equal(
        result.method,
        'compass-elevation-regions'
    )
})
