
import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
    normalizeDegrees,
    shortestAngularDifference,
    calculateAngularSeparation,
    calculatePoseDifference,
    generateMovementInstructions,
    evaluateScanAlignment
} from './scanGuidance.js'

function approximately(actual, expected, tolerance = 0.00001) {
    assert.ok(
        Math.abs(actual - expected) <= tolerance,
        `Expected ${expected}, received ${actual}`
    )
}

function pose(overrides = {}) {
    return {
        azimuth: 170,
        elevation: 70,
        roll: 0,
        orientation: 'landscape',
        ...overrides
    }
}

function difference(overrides = {}) {
    return calculatePoseDifference({
        currentPose: pose(overrides),
        targetPose: pose()
    })
}

function alignment(overrides = {}, options = {}) {
    return evaluateScanAlignment({
        currentPose: pose(overrides),
        targetPose: pose(),
        isStable: true,
        sensorReady: true,
        ...options
    })
}

function instruction(overrides, axis) {
    const instructions = generateMovementInstructions({
        poseDifference: difference(overrides),
        targetOrientation: 'landscape'
    })

    return instructions.find(item => item.axis === axis)
}

// Angular normalization

test('normalizes angles above 360 degrees', () => {
    assert.equal(normalizeDegrees(370), 10)
})

test('normalizes negative angles', () => {
    assert.equal(normalizeDegrees(-10), 350)
})

test('normalizes full rotation to zero', () => {
    assert.equal(normalizeDegrees(360), 0)
})

test('rejects invalid angles', () => {
    assert.equal(normalizeDegrees(NaN), null)
    assert.equal(normalizeDegrees(Infinity), null)
    assert.equal(normalizeDegrees(null), null)
})

test('wraparound produces shortest right turn', () => {
    assert.equal(
        shortestAngularDifference(350, 10),
        20
    )
})

test('wraparound produces shortest left turn', () => {
    assert.equal(
        shortestAngularDifference(10, 350),
        -20
    )
})

test('identical directions produce zero difference', () => {
    assert.equal(
        shortestAngularDifference(170, 170),
        0
    )
})

test('opposite direction uses deterministic turn', () => {
    assert.equal(
        shortestAngularDifference(0, 180),
        -180
    )
})

test('invalid angular differences are rejected', () => {
    assert.equal(
        shortestAngularDifference(null, 170),
        null
    )
})

// Spherical angular separation

test('identical camera directions have zero separation', () => {
    approximately(
        calculateAngularSeparation({
            currentAzimuth: 170,
            currentElevation: 70,
            targetAzimuth: 170,
            targetElevation: 70
        }),
        0
    )
})

test('perpendicular horizon directions are 90 degrees apart', () => {
    approximately(
        calculateAngularSeparation({
            currentAzimuth: 0,
            currentElevation: 0,
            targetAzimuth: 90,
            targetElevation: 0
        }),
        90
    )
})

test('opposite horizon directions are 180 degrees apart', () => {
    approximately(
        calculateAngularSeparation({
            currentAzimuth: 0,
            currentElevation: 0,
            targetAzimuth: 180,
            targetElevation: 0
        }),
        180
    )
})

test('vertical separation matches elevation difference', () => {
    approximately(
        calculateAngularSeparation({
            currentAzimuth: 170,
            currentElevation: 40,
            targetAzimuth: 170,
            targetElevation: 70
        }),
        30
    )
})

test('azimuth separation decreases at higher elevation', () => {
    const separation = calculateAngularSeparation({
        currentAzimuth: 150,
        currentElevation: 70,
        targetAzimuth: 170,
        targetElevation: 70
    })

    assert.ok(separation > 0)
    assert.ok(separation < 20)
})

test('zenith directions coincide regardless of azimuth', () => {
    approximately(
        calculateAngularSeparation({
            currentAzimuth: 0,
            currentElevation: 90,
            targetAzimuth: 180,
            targetElevation: 90
        }),
        0
    )
})

test('invalid elevation is rejected', () => {
    assert.equal(
        calculateAngularSeparation({
            currentAzimuth: 170,
            currentElevation: 100,
            targetAzimuth: 170,
            targetElevation: 70
        }),
        null
    )
})

// Pose differences

test('calculates correct azimuth difference', () => {
    assert.equal(
        difference({ azimuth: 187 }).azimuthDifference,
        -17
    )
})

test('calculates correct elevation difference', () => {
    assert.equal(
        difference({ elevation: 55 }).elevationDifference,
        15
    )
})

test('calculates correct roll difference', () => {
    assert.equal(
        difference({ roll: -5 }).rollDifference,
        5
    )
})

test('detects matching phone orientation', () => {
    assert.equal(
        difference().orientationMatches,
        true
    )
})

test('detects incorrect phone orientation', () => {
    assert.equal(
        difference({
            orientation: 'portrait'
        }).orientationMatches,
        false
    )
})

test('unknown phone orientation is unavailable', () => {
    assert.equal(
        difference({
            orientation: null
        }).orientationMatches,
        null
    )
})

test('near-zenith azimuth and roll are suppressed', () => {
    const result = difference({
        elevation: 85
    })

    assert.equal(result.azimuthReliable, false)
    assert.equal(result.azimuthDifference, null)
    assert.equal(result.rollDifference, null)
})

test('missing roll is not interpreted as zero', () => {
    assert.equal(
        difference({ roll: null }).rollDifference,
        null
    )
})

test('missing pose is rejected', () => {
    assert.equal(
        calculatePoseDifference({
            currentPose: null,
            targetPose: pose()
        }),
        null
    )
})

// Movement instructions

test('instructs user to turn left', () => {
    const result = instruction(
        { azimuth: 187 },
        'azimuth'
    )

    assert.equal(result.direction, 'left')
    assert.equal(result.message, 'Turn left 17°')
})

test('instructs user to turn right', () => {
    const result = instruction(
        { azimuth: 160 },
        'azimuth'
    )

    assert.equal(result.direction, 'right')
    assert.equal(result.message, 'Turn right 10°')
})

test('instructs user to tilt upward', () => {
    const result = instruction(
        { elevation: 55 },
        'elevation'
    )

    assert.equal(result.direction, 'up')
    assert.equal(result.message, 'Tilt upward 15°')
})

test('instructs user to tilt downward', () => {
    const result = instruction(
        { elevation: 80 },
        'elevation'
    )

    assert.equal(result.direction, 'down')
})

test('generates positive roll correction', () => {
    const result = instruction(
        { roll: -5 },
        'roll'
    )

    assert.equal(result.direction, 'clockwise')
})

test('generates negative roll correction', () => {
    const result = instruction(
        { roll: 5 },
        'roll'
    )

    assert.equal(result.direction, 'counterclockwise')
})

test('instructs user to switch orientation', () => {
    const result = instruction(
        { orientation: 'portrait' },
        'orientation'
    )

    assert.equal(
        result.message,
        'Switch to landscape'
    )
})

test('roll guidance is suppressed in wrong orientation', () => {
    const result = instruction(
        {
            orientation: 'portrait',
            roll: 10
        },
        'roll'
    )

    assert.equal(result.status, 'unavailable')
})

test('three-degree difference is within tolerance', () => {
    const result = instruction(
        { azimuth: 173 },
        'azimuth'
    )

    assert.equal(result.status, 'aligned')
})

test('difference above tolerance requires adjustment', () => {
    const result = instruction(
        { azimuth: 173.1 },
        'azimuth'
    )

    assert.equal(result.status, 'adjust')
})

// Capture readiness

test('perfect alignment is ready when stable', () => {
    const result = alignment()

    assert.equal(result.isAligned, true)
    assert.equal(result.ready, true)
    assert.equal(result.status, 'ready')
})

test('perfect alignment satisfies all five criteria', () => {
    const result = alignment()

    assert.equal(result.alignedCriteria, 5)
    assert.equal(result.totalCriteria, 5)
    assert.equal(result.alignmentPercentage, 100)
})

test('unstable camera is not ready', () => {
    const result = alignment({}, {
        isStable: false
    })

    assert.equal(result.ready, false)
    assert.equal(result.status, 'stabilizing')
})

test('unavailable sensors prevent readiness', () => {
    const result = alignment({}, {
        sensorReady: false
    })

    assert.equal(result.ready, false)
    assert.equal(result.status, 'sensor-unavailable')
})

test('incorrect azimuth prevents readiness', () => {
    assert.equal(
        alignment({ azimuth: 180 }).ready,
        false
    )
})

test('incorrect elevation prevents readiness', () => {
    assert.equal(
        alignment({ elevation: 60 }).ready,
        false
    )
})

test('incorrect roll prevents readiness', () => {
    assert.equal(
        alignment({ roll: 8 }).ready,
        false
    )
})

test('incorrect phone orientation prevents readiness', () => {
    assert.equal(
        alignment({
            orientation: 'portrait'
        }).ready,
        false
    )
})

test('missing roll prevents readiness', () => {
    assert.equal(
        alignment({ roll: null }).ready,
        false
    )
})

test('overhead pose cannot report ready', () => {
    const result = alignment({
        elevation: 90
    }, {
        targetPose: pose({ elevation: 90 })
    })

    assert.equal(result.ready, false)
    assert.equal(
        result.status,
        'overhead-alignment-unavailable'
    )
})

test('combined angular separation can prevent readiness', () => {
    const result = alignment({
        azimuth: 173,
        elevation: 67
    })

    assert.equal(result.criteria.azimuth, true)
    assert.equal(result.criteria.elevation, true)
    assert.equal(result.criteria.angularSeparation, false)
    assert.equal(result.ready, false)
})

test('custom alignment tolerances are supported', () => {
    const result = alignment({
        azimuth: 174
    }, {
        azimuthTolerance: 5,
        angularTolerance: 5
    })

    assert.equal(result.ready, true)
})

test('negative alignment tolerances are rejected', () => {
    assert.equal(
        alignment({}, {
            rollTolerance: -1
        }),
        null
    )
})

test('guidance remains explicitly unverified', () => {
    assert.equal(alignment().verified, false)
})
