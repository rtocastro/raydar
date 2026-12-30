
import test from 'node:test'
import assert from 'node:assert/strict'

import {
    generateSkySamples,
    prepareScan,
    isDirectionCovered,
    calculateSkyCoverage
} from './skyCoverage.js'

function createScan(
    azimuth = 0,
    elevation = 0,
    horizontalFov = 60,
    verticalFov = 40
) {
    const a = azimuth * Math.PI / 180
    const e = elevation * Math.PI / 180

    return {
        imageOrientation: {
            geographicBasis: {
                forward: {
                    x: Math.sin(a) * Math.cos(e),
                    y: Math.cos(a) * Math.cos(e),
                    z: Math.sin(e)
                },
                up: {
                    x: -Math.sin(a) * Math.sin(e),
                    y: -Math.cos(a) * Math.sin(e),
                    z: Math.cos(e)
                },
                right: {
                    x: Math.cos(a),
                    y: -Math.sin(a),
                    z: 0
                }
            }
        },
        cameraIntrinsics: {
            horizontalFov,
            verticalFov
        }
    }
}

function near(actual, expected, tolerance = 0.000001) {
    assert.ok(
        Math.abs(actual - expected) <= tolerance,
        `Expected ${expected}, received ${actual}`
    )
}

test('Generates requested number of samples', () => {
    assert.equal(generateSkySamples(1000).length, 1000)
})

test('Default sampling generates 10000 directions', () => {
    assert.equal(generateSkySamples().length, 10000)
})

test('All samples are unit vectors', () => {
    for (const point of generateSkySamples(1000)) {
        near(Math.hypot(point.x, point.y, point.z), 1)
    }
})

test('All samples remain above horizon', () => {
    for (const point of generateSkySamples(1000)) {
        assert.ok(point.z >= 0 && point.z <= 1)
    }
})

test('Samples have equal-area vertical distribution', () => {
    const samples = generateSkySamples(1000)

    const averageZ = samples.reduce(
        (sum, point) => sum + point.z, 0
    ) / samples.length

    near(averageZ, 0.5)

    assert.equal(
        samples.filter(point => point.z < 0.5).length,
        500
    )
})

test('Sampling is deterministic', () => {
    assert.deepEqual(
        generateSkySamples(100),
        generateSkySamples(100)
    )
})

test('Reject invalid sample counts', () => {
    for (const count of [0, -1, 1.5, NaN, 100001]) {
        assert.equal(generateSkySamples(count), null)
    }
})

test('Valid scan can be prepared', () => {
    assert.ok(prepareScan(createScan()))
})

test('Reject missing scan metadata', () => {
    assert.equal(prepareScan({}), null)
    assert.equal(prepareScan(null), null)
})

test('Reject invalid field of view', () => {
    assert.equal(
        prepareScan(createScan(0, 0, 0, 40)),
        null
    )

    assert.equal(
        prepareScan(createScan(0, 0, 60, 180)),
        null
    )
})

test('Reject non-unit orientation basis', () => {
    const scan = createScan()

    scan.imageOrientation.geographicBasis.forward.y = 2

    assert.equal(prepareScan(scan), null)
})

test('Reject non-perpendicular orientation basis', () => {
    const scan = createScan()

    scan.imageOrientation.geographicBasis.up = {
        x: 0, y: 1, z: 0
    }

    assert.equal(prepareScan(scan), null)
})

test('Camera center direction is covered', () => {
    const scan = prepareScan(createScan())

    assert.equal(
        isDirectionCovered({ x: 0, y: 1, z: 0 }, scan),
        true
    )
})

test('Direction behind camera is not covered', () => {
    const scan = prepareScan(createScan())

    assert.equal(
        isDirectionCovered({ x: 0, y: -1, z: 0 }, scan),
        false
    )
})

test('Direction outside horizontal FOV is excluded', () => {
    const scan = prepareScan(createScan())

    assert.equal(
        isDirectionCovered({ x: 1, y: 1, z: 0 }, scan),
        false
    )
})

test('Direction outside vertical FOV is excluded', () => {
    const scan = prepareScan(createScan())

    assert.equal(
        isDirectionCovered({ x: 0, y: 1, z: 1 }, scan),
        false
    )
})

test('Below-horizon directions are excluded', () => {
    const scan = prepareScan(createScan())

    assert.equal(
        isDirectionCovered({ x: 0, y: 1, z: -0.1 }, scan),
        false
    )
})

test('No scans produce zero coverage', () => {
    const result = calculateSkyCoverage([])

    assert.equal(result.coveragePercentage, 0)
    assert.equal(result.remainingPercentage, 100)
})

test('Single photograph produces positive coverage', () => {
    const result = calculateSkyCoverage([createScan()])

    assert.ok(result.coveragePercentage > 0)
    assert.ok(result.coveragePercentage < 100)
})

test('Duplicate scans do not increase coverage', () => {
    const scan = createScan()

    const single = calculateSkyCoverage([scan])
    const duplicate = calculateSkyCoverage([scan, scan])

    assert.equal(
        single.coveredSamples,
        duplicate.coveredSamples
    )
})

test('Non-overlapping scans add coverage', () => {
    const north = createScan(0)
    const south = createScan(180)

    const a = calculateSkyCoverage([north])
    const b = calculateSkyCoverage([south])
    const combined = calculateSkyCoverage([north, south])

    assert.equal(
        combined.coveredSamples,
        a.coveredSamples + b.coveredSamples
    )
})

test('Partially overlapping scans count unique coverage', () => {
    const a = createScan(0)
    const b = createScan(30)

    const first = calculateSkyCoverage([a])
    const second = calculateSkyCoverage([b])
    const combined = calculateSkyCoverage([a, b])

    assert.ok(
        combined.coveredSamples > first.coveredSamples
    )

    assert.ok(
        combined.coveredSamples > second.coveredSamples
    )

    assert.ok(
        combined.coveredSamples <
        first.coveredSamples + second.coveredSamples
    )
})

test('Downward-facing scan produces zero coverage', () => {
    const result = calculateSkyCoverage([
        createScan(0, -90)
    ])

    assert.equal(result.coveragePercentage, 0)
})

test('Overhead scan produces positive coverage', () => {
    const result = calculateSkyCoverage([
        createScan(0, 90)
    ])

    assert.ok(result.coveragePercentage > 0)
})

test('Invalid scans are skipped', () => {
    const result = calculateSkyCoverage([
        createScan(),
        {},
        null
    ])

    assert.equal(result.totalScans, 3)
    assert.equal(result.compatibleScans, 1)
})

test('Covered and uncovered samples equal total samples', () => {
    const result = calculateSkyCoverage([createScan()])

    assert.equal(
        result.coveredSamples + result.uncoveredSamples,
        result.sampleCount
    )

    near(
        result.coveragePercentage +
        result.remainingPercentage,
        100
    )
})

test('Overhead coverage matches analytical solid angle', () => {
    const horizontal = 60 * Math.PI / 180
    const vertical = 40 * Math.PI / 180

    const solidAngle = 4 * Math.asin(
        Math.sin(horizontal / 2) *
        Math.sin(vertical / 2)
    )

    const expected = solidAngle / (2 * Math.PI) * 100

    const result = calculateSkyCoverage([
        createScan(0, 90, 60, 40)
    ], 50000)

    near(result.coveragePercentage, expected, 0.15)
})

test('Horizon scan covers half its total solid angle', () => {
    const horizontal = 60 * Math.PI / 180
    const vertical = 40 * Math.PI / 180

    const solidAngle = 4 * Math.asin(
        Math.sin(horizontal / 2) *
        Math.sin(vertical / 2)
    )

    const expected = solidAngle / (4 * Math.PI) * 100

    const result = calculateSkyCoverage([
        createScan(0, 0, 60, 40)
    ], 50000)

    near(result.coveragePercentage, expected, 0.15)
})

test('Five cardinal and overhead scans cover hemisphere', () => {
    const scans = [
        createScan(0, 0, 90, 90),
        createScan(90, 0, 90, 90),
        createScan(180, 0, 90, 90),
        createScan(270, 0, 90, 90),
        createScan(0, 90, 90, 90)
    ]

    const result = calculateSkyCoverage(scans)

    near(result.coveragePercentage, 100)
})

test('Coverage remains explicitly unverified', () => {
    const result = calculateSkyCoverage([createScan()])

    assert.equal(result.verified, false)
    assert.equal(result.method, 'fibonacci-hemisphere')
})

test('Reject invalid coverage configuration', () => {
    assert.equal(calculateSkyCoverage(null), null)
    assert.equal(calculateSkyCoverage([], 0), null)
})
