
import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
    createCameraBasis,
    generateCameraCandidates,
    scoreCameraCandidate,
    recommendScans
} from './scanRecommendations.js'

function approximately(actual, expected, tolerance = 0.000001) {
    assert.ok(
        Math.abs(actual - expected) <= tolerance,
        `Expected ${expected}, received ${actual}`
    )
}

function dot(a, b) {
    return a.x * b.x + a.y * b.y + a.z * b.z
}

function point(
    azimuth,
    elevation,
    seasonId = 'summer',
    covered = false
) {
    return {
        azimuth,
        elevation,
        seasonId,
        covered
    }
}

function gaps(points = []) {
    return {
        regions: [
            {
                id: 'test-region',
                points
            }
        ]
    }
}

function candidate(
    azimuth = 0,
    elevation = 0,
    orientation = 'landscape'
) {
    return {
        id: 'test-candidate',
        azimuth,
        elevation,
        orientation,
        basis: createCameraBasis({
            azimuth,
            elevation
        })
    }
}

function score(points, options = {}) {
    return scoreCameraCandidate({
        candidate: candidate(),
        solarGaps: gaps(points),
        horizontalFov: 90,
        verticalFov: 90,
        ...options
    })
}

function recommend(points, options = {}) {
    return recommendScans({
        solarGaps: gaps(points),
        useExperimentalProfile: true,
        ...options
    })
}

// Camera basis tests

test('north-facing camera basis', () => {
    const basis = createCameraBasis({
        azimuth: 0,
        elevation: 0
    })

    approximately(basis.forward.x, 0)
    approximately(basis.forward.y, 1)
    approximately(basis.forward.z, 0)

    approximately(basis.up.z, 1)
    approximately(basis.right.x, 1)
})

test('east-facing camera basis', () => {
    const basis = createCameraBasis({
        azimuth: 90,
        elevation: 0
    })

    approximately(basis.forward.x, 1)
    approximately(basis.forward.y, 0)
    approximately(basis.right.y, -1)
})

test('south-facing camera basis', () => {
    const basis = createCameraBasis({
        azimuth: 180,
        elevation: 0
    })

    approximately(basis.forward.y, -1)
    approximately(basis.right.x, -1)
})

test('west-facing camera basis', () => {
    const basis = createCameraBasis({
        azimuth: 270,
        elevation: 0
    })

    approximately(basis.forward.x, -1)
    approximately(basis.right.y, 1)
})

test('camera pointing at 45 degree elevation', () => {
    const basis = createCameraBasis({
        azimuth: 0,
        elevation: 45
    })

    approximately(basis.forward.y, Math.SQRT1_2)
    approximately(basis.forward.z, Math.SQRT1_2)
})

test('camera pointing directly overhead', () => {
    const basis = createCameraBasis({
        azimuth: 180,
        elevation: 90
    })

    approximately(basis.forward.x, 0)
    approximately(basis.forward.y, 0)
    approximately(basis.forward.z, 1)
})

test('camera basis vectors have unit length', () => {
    const basis = createCameraBasis({
        azimuth: 137,
        elevation: 48
    })

    for (const vector of Object.values(basis)) {
        approximately(dot(vector, vector), 1)
    }
})

test('camera basis vectors are perpendicular', () => {
    const basis = createCameraBasis({
        azimuth: 137,
        elevation: 48
    })

    approximately(dot(basis.forward, basis.up), 0)
    approximately(dot(basis.forward, basis.right), 0)
    approximately(dot(basis.up, basis.right), 0)
})

test('camera basis has correct handedness', () => {
    const { forward, up, right } = createCameraBasis({
        azimuth: 137,
        elevation: 48
    })

    const cross = {
        x: forward.y * up.z - forward.z * up.y,
        y: forward.z * up.x - forward.x * up.z,
        z: forward.x * up.y - forward.y * up.x
    }

    approximately(cross.x, right.x)
    approximately(cross.y, right.y)
    approximately(cross.z, right.z)
})

test('invalid camera coordinates are rejected', () => {
    assert.equal(
        createCameraBasis({
            azimuth: NaN,
            elevation: 30
        }),
        null
    )

    assert.equal(
        createCameraBasis({
            azimuth: 0,
            elevation: -10
        }),
        null
    )

    assert.equal(
        createCameraBasis({
            azimuth: 0,
            elevation: 100
        }),
        null
    )
})

// Candidate generation tests

test('default grid generates 720 candidates', () => {
    assert.equal(
        generateCameraCandidates().length,
        720
    )
})

test('default grid includes 360 portrait candidates', () => {
    const candidates = generateCameraCandidates()

    assert.equal(
        candidates.filter(
            c => c.orientation === 'portrait'
        ).length,
        360
    )
})

test('default grid includes 360 landscape candidates', () => {
    const candidates = generateCameraCandidates()

    assert.equal(
        candidates.filter(
            c => c.orientation === 'landscape'
        ).length,
        360
    )
})

test('candidate identifiers are unique', () => {
    const candidates = generateCameraCandidates()

    const ids = new Set(
        candidates.map(c => c.id)
    )

    assert.equal(ids.size, candidates.length)
})

test('custom grid produces expected candidate count', () => {
    const candidates = generateCameraCandidates({
        azimuthStep: 90,
        elevationStep: 45
    })

    assert.equal(candidates.length, 24)
})

test('grid always includes zenith', () => {
    const candidates = generateCameraCandidates({
        azimuthStep: 90,
        elevationStep: 40
    })

    assert.ok(
        candidates.some(c => c.elevation === 90)
    )
})

test('zenith candidates have undefined roll reference', () => {
    const candidates = generateCameraCandidates()

    const overhead = candidates.filter(
        c => c.elevation === 90
    )

    assert.ok(
        overhead.every(c => c.roll === null)
    )
})

test('invalid grid increments are rejected', () => {
    assert.equal(
        generateCameraCandidates({
            azimuthStep: 0
        }),
        null
    )

    assert.equal(
        generateCameraCandidates({
            elevationStep: -10
        }),
        null
    )

    assert.equal(
        generateCameraCandidates({
            azimuthStep: 2.5
        }),
        null
    )
})

// Candidate scoring tests

test('centered solar position is captured', () => {
    const result = score([
        point(0, 0)
    ])

    assert.equal(result.additionalPoints, 1)
    assert.equal(result.missingCoverageGain, 100)
})

test('position behind camera is excluded', () => {
    const result = score([
        point(180, 0)
    ])

    assert.equal(result.additionalPoints, 0)
})

test('position outside horizontal field is excluded', () => {
    const result = score([
        point(60, 0)
    ])

    assert.equal(result.additionalPoints, 0)
})

test('position outside vertical field is excluded', () => {
    const result = score([
        point(0, 60)
    ])

    assert.equal(result.additionalPoints, 0)
})

test('position inside both fields is captured', () => {
    const result = score([
        point(20, 20)
    ])

    assert.equal(result.additionalPoints, 1)
})

test('already covered positions are excluded', () => {
    const result = score([
        point(0, 0, 'summer', true),
        point(10, 10)
    ])

    assert.equal(result.totalMissingPoints, 1)
    assert.equal(result.additionalPoints, 1)
})

test('partial coverage gain is calculated correctly', () => {
    const result = score([
        point(0, 0),
        point(10, 10),
        point(180, 0),
        point(90, 0)
    ])

    assert.equal(result.additionalPoints, 2)
    assert.equal(result.totalMissingPoints, 4)
    assert.equal(result.remainingMissingPoints, 2)
    assert.equal(result.missingCoverageGain, 50)
})

test('seasonal gains are preserved', () => {
    const result = score([
        point(0, 0, 'summer'),
        point(10, 10, 'summer'),
        point(0, 20, 'winter')
    ])

    assert.equal(result.seasonalGains.summer, 2)
    assert.equal(result.seasonalGains.winter, 1)
})

test('regional gains are preserved', () => {
    const result = score([
        point(0, 0),
        point(10, 10)
    ])

    assert.equal(
        result.regionalGains['test-region'],
        2
    )
})

test('invalid field of view is rejected', () => {
    assert.equal(
        score([point(0, 0)], {
            horizontalFov: 0
        }),
        null
    )
})

test('invalid solar positions are excluded', () => {
    const result = score([
        null,
        {},
        point(0, -10),
        point(0, 100),
        point(0, 0)
    ])

    assert.equal(result.totalMissingPoints, 1)
    assert.equal(result.additionalPoints, 1)
})

test('empty gaps produce zero gain', () => {
    const result = score([])

    assert.equal(result.additionalPoints, 0)
    assert.equal(result.missingCoverageGain, 0)
})

test('landscape captures wider horizontal coverage', () => {
    const points = [
        point(30, 0),
        point(330, 0)
    ]

    const landscape = score(points, {
        horizontalFov: 66.6,
        verticalFov: 40.56
    })

    const portrait = score(points, {
        horizontalFov: 40.56,
        verticalFov: 66.6
    })

    assert.equal(landscape.additionalPoints, 2)
    assert.equal(portrait.additionalPoints, 0)
})

test('portrait captures greater vertical coverage', () => {
    const points = [
        point(0, 30)
    ]

    const landscape = score(points, {
        horizontalFov: 66.6,
        verticalFov: 40.56
    })

    const portrait = score(points, {
        horizontalFov: 40.56,
        verticalFov: 66.6
    })

    assert.equal(landscape.additionalPoints, 0)
    assert.equal(portrait.additionalPoints, 1)
})

// Recommendation ranking tests

test('recommendation engine evaluates 720 candidates', () => {
    const result = recommend([
        point(180, 30)
    ])

    assert.equal(result.evaluatedCandidates, 720)
})

test('recommendations are ranked by additional coverage', () => {
    const result = recommend([
        point(180, 30),
        point(170, 35),
        point(190, 40),
        point(90, 10)
    ])

    for (
        let i = 1;
        i < result.recommendations.length;
        i++
    ) {
        assert.ok(
            result.recommendations[i - 1].additionalPoints >=
            result.recommendations[i].additionalPoints
        )
    }
})

test('best recommendation matches first ranked candidate', () => {
    const result = recommend([
        point(180, 30)
    ])

    assert.deepEqual(
        result.bestRecommendation,
        result.recommendations[0]
    )
})

test('recommendation limit is respected', () => {
    const result = recommend([
        point(180, 30)
    ], {
        maxRecommendations: 3
    })

    assert.equal(result.recommendations.length, 3)
})

test('recommendation ranks begin at one', () => {
    const result = recommend([
        point(180, 30)
    ])

    result.recommendations.forEach((item, index) => {
        assert.equal(item.rank, index + 1)
    })
})

test('best candidate captures clustered solar positions', () => {
    const result = recommend([
        point(170, 30),
        point(180, 35),
        point(190, 40)
    ])

    assert.equal(
        result.bestRecommendation.additionalPoints,
        3
    )
})

test('zero gain candidates are excluded', () => {
    const result = recommend([
        point(180, 30)
    ])

    assert.ok(
        result.recommendations.every(
            c => c.additionalPoints > 0
        )
    )
})

test('no missing positions produces no recommendation', () => {
    const result = recommend([])

    assert.equal(result.recommendations.length, 0)
    assert.equal(result.bestRecommendation, null)
})

test('experimental camera profile requires opt-in', () => {
    assert.equal(
        recommend([point(180, 30)], {
            useExperimentalProfile: false
        }),
        null
    )
})

test('unsupported zoom is rejected', () => {
    assert.equal(
        recommend([point(180, 30)], {
            zoom: 2
        }),
        null
    )
})

test('recommendations are deterministic', () => {
    const points = [
        point(180, 30),
        point(170, 40)
    ]

    assert.deepEqual(
        recommend(points),
        recommend(points)
    )
})

test('invalid recommendation limit is rejected', () => {
    assert.equal(
        recommend([point(180, 30)], {
            maxRecommendations: 0
        }),
        null
    )
})

test('recommendations remain explicitly experimental', () => {
    const result = recommend([
        point(180, 30)
    ])

    assert.equal(result.verified, false)
    assert.equal(result.bestRecommendation.verified, false)
    assert.equal(
        result.bestRecommendation.profileStatus,
        'experimental'
    )
})
