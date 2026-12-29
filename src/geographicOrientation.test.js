
import test from 'node:test'
import assert from 'node:assert/strict'

import {
    getGeographicOrientationBasis
} from './geographicOrientation.js'

import {
    getCameraOrientationBasis
} from './cameraGeometry.js'

import {
    rotateVectorToGeographic
} from './geographicDirection.js'

const EPSILON = 0.000001

const basis = {
    forward: { x: 0, y: 1, z: 0 },
    up: { x: 0, y: 0, z: 1 },
    right: { x: 1, y: 0, z: 0 }
}

function approximatelyEqual(a, b) {
    assert.ok(
        Math.abs(a - b) < EPSILON,
        `Expected ${a} to equal ${b}`
    )
}

function assertVector(actual, expected) {
    approximatelyEqual(actual.x, expected.x)
    approximatelyEqual(actual.y, expected.y)
    approximatelyEqual(actual.z, expected.z)
}

function length(v) {
    return Math.hypot(v.x, v.y, v.z)
}

function dot(a, b) {
    return a.x * b.x +
        a.y * b.y +
        a.z * b.z
}

function cross(a, b) {
    return {
        x: a.y * b.z - a.z * b.y,
        y: a.z * b.x - a.x * b.z,
        z: a.x * b.y - a.y * b.x
    }
}

test('Zero offset preserves original basis', () => {
    const result = getGeographicOrientationBasis(basis, 0)

    assertVector(result.forward, basis.forward)
    assertVector(result.up, basis.up)
    assertVector(result.right, basis.right)
})

test('90 degree offset rotates north toward east', () => {
    const result = getGeographicOrientationBasis(basis, 90)

    assertVector(result.forward, { x: 1, y: 0, z: 0 })
    assertVector(result.up, { x: 0, y: 0, z: 1 })
    assertVector(result.right, { x: 0, y: -1, z: 0 })
})

test('180 degree offset rotates north toward south', () => {
    const result = getGeographicOrientationBasis(basis, 180)

    assertVector(result.forward, { x: 0, y: -1, z: 0 })
    assertVector(result.up, { x: 0, y: 0, z: 1 })
    assertVector(result.right, { x: -1, y: 0, z: 0 })
})

test('270 degree offset rotates north toward west', () => {
    const result = getGeographicOrientationBasis(basis, 270)

    assertVector(result.forward, { x: -1, y: 0, z: 0 })
    assertVector(result.up, { x: 0, y: 0, z: 1 })
    assertVector(result.right, { x: 0, y: 1, z: 0 })
})

test('360 degree offset restores original basis', () => {
    const result = getGeographicOrientationBasis(basis, 360)

    assertVector(result.forward, basis.forward)
    assertVector(result.up, basis.up)
    assertVector(result.right, basis.right)
})

test('Negative offset matches equivalent positive offset', () => {
    const negative = getGeographicOrientationBasis(basis, -90)
    const positive = getGeographicOrientationBasis(basis, 270)

    assertVector(negative.forward, positive.forward)
    assertVector(negative.up, positive.up)
    assertVector(negative.right, positive.right)
})

test('Original basis is not mutated', () => {
    const original = JSON.stringify(basis)

    getGeographicOrientationBasis(basis, 90)

    assert.equal(JSON.stringify(basis), original)
})

for (const camera of ['environment', 'user']) {
    const nativeBasis = getCameraOrientationBasis(
        35, 72, 18, camera
    )

    const offsets = [0, 45, 90, 180, 270, 360, -45]

    test(`${camera}: vectors maintain unit length`, () => {
        for (const offset of offsets) {
            const result = getGeographicOrientationBasis(
                nativeBasis, offset
            )

            approximatelyEqual(length(result.forward), 1)
            approximatelyEqual(length(result.up), 1)
            approximatelyEqual(length(result.right), 1)
        }
    })

    test(`${camera}: vectors remain perpendicular`, () => {
        for (const offset of offsets) {
            const result = getGeographicOrientationBasis(
                nativeBasis, offset
            )

            approximatelyEqual(dot(result.forward, result.up), 0)
            approximatelyEqual(dot(result.forward, result.right), 0)
            approximatelyEqual(dot(result.up, result.right), 0)
        }
    })

    test(`${camera}: handedness is preserved`, () => {
        for (const offset of offsets) {
            const result = getGeographicOrientationBasis(
                nativeBasis, offset
            )

            assertVector(
                cross(result.forward, result.up),
                result.right
            )
        }
    })

    test(`${camera}: vertical components remain unchanged`, () => {
        for (const offset of offsets) {
            const result = getGeographicOrientationBasis(
                nativeBasis, offset
            )

            approximatelyEqual(
                result.forward.z, nativeBasis.forward.z
            )
            approximatelyEqual(
                result.up.z, nativeBasis.up.z
            )
            approximatelyEqual(
                result.right.z, nativeBasis.right.z
            )
        }
    })

    test(`${camera}: forward matches existing geographic engine`, () => {
        for (const offset of offsets) {
            const result = getGeographicOrientationBasis(
                nativeBasis, offset
            )

            assertVector(
                result.forward,
                rotateVectorToGeographic(
                    nativeBasis.forward, offset
                )
            )
        }
    })
}

test('Reject missing basis', () => {
    assert.equal(
        getGeographicOrientationBasis(null, 90),
        null
    )
})

test('Reject invalid north offset', () => {
    for (const offset of [null, NaN, Infinity, undefined]) {
        assert.equal(
            getGeographicOrientationBasis(basis, offset),
            null
        )
    }
})

test('Reject incomplete basis', () => {
    assert.equal(
        getGeographicOrientationBasis({
            forward: basis.forward
        }, 90),
        null
    )
})

test('Reject invalid vector components', () => {
    assert.equal(
        getGeographicOrientationBasis({
            ...basis,
            up: { x: NaN, y: 0, z: 1 }
        }, 90),
        null
    )
})
