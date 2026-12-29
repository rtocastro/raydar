
import test from 'node:test'
import assert from 'node:assert/strict'

import { rotateImageBasis } from './imageOrientation.js'
import { getCameraOrientationBasis } from './cameraGeometry.js'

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

function assertBasis(actual, expected) {
    assertVector(actual.forward, expected.forward)
    assertVector(actual.up, expected.up)
    assertVector(actual.right, expected.right)
}

function length(v) {
    return Math.hypot(v.x, v.y, v.z)
}

function dot(a, b) {
    return a.x * b.x + a.y * b.y + a.z * b.z
}

function cross(a, b) {
    return {
        x: a.y * b.z - a.z * b.y,
        y: a.z * b.x - a.x * b.z,
        z: a.x * b.y - a.y * b.x
    }
}

test('Zero rotation preserves original basis', () => {
    assertBasis(rotateImageBasis(basis, 0), basis)
})

test('90 degree clockwise rotation', () => {
    const result = rotateImageBasis(basis, 90)

    assertVector(result.forward, basis.forward)
    assertVector(result.up, { x: 1, y: 0, z: 0 })
    assertVector(result.right, { x: 0, y: 0, z: -1 })
})

test('180 degree rotation', () => {
    const result = rotateImageBasis(basis, 180)

    assertVector(result.forward, basis.forward)
    assertVector(result.up, { x: 0, y: 0, z: -1 })
    assertVector(result.right, { x: -1, y: 0, z: 0 })
})

test('270 degree clockwise rotation', () => {
    const result = rotateImageBasis(basis, 270)

    assertVector(result.forward, basis.forward)
    assertVector(result.up, { x: -1, y: 0, z: 0 })
    assertVector(result.right, { x: 0, y: 0, z: 1 })
})

test('360 degree rotation restores original basis', () => {
    assertBasis(rotateImageBasis(basis, 360), basis)
})

test('Negative rotation matches equivalent positive rotation', () => {
    assertBasis(
        rotateImageBasis(basis, -90),
        rotateImageBasis(basis, 270)
    )
})

test('45 degree rotation', () => {
    const result = rotateImageBasis(basis, 45)
    const diagonal = Math.SQRT1_2

    assertVector(result.up, {
        x: diagonal,
        y: 0,
        z: diagonal
    })

    assertVector(result.right, {
        x: diagonal,
        y: 0,
        z: -diagonal
    })
})

test('Sequential rotations combine correctly', () => {
    const first = rotateImageBasis(basis, 30)
    const second = rotateImageBasis(first, 60)

    assertBasis(second, rotateImageBasis(basis, 90))
})

test('Inverse rotation restores original basis', () => {
    const rotated = rotateImageBasis(basis, 37)

    assertBasis(
        rotateImageBasis(rotated, -37),
        basis
    )
})

test('Rotation does not mutate original basis', () => {
    const original = JSON.stringify(basis)

    rotateImageBasis(basis, 90)

    assert.equal(JSON.stringify(basis), original)
})

for (const camera of ['environment', 'user']) {
    const nativeBasis = getCameraOrientationBasis(
        35, 72, 18, camera
    )

    const angles = [0, 30, 90, 135, 180, 270, 360, -45]

    test(`${camera}: forward direction remains unchanged`, () => {
        for (const angle of angles) {
            const result = rotateImageBasis(nativeBasis, angle)

            assertVector(result.forward, nativeBasis.forward)
        }
    })

    test(`${camera}: vectors maintain unit length`, () => {
        for (const angle of angles) {
            const result = rotateImageBasis(nativeBasis, angle)

            approximatelyEqual(length(result.forward), 1)
            approximatelyEqual(length(result.up), 1)
            approximatelyEqual(length(result.right), 1)
        }
    })

    test(`${camera}: vectors remain perpendicular`, () => {
        for (const angle of angles) {
            const result = rotateImageBasis(nativeBasis, angle)

            approximatelyEqual(dot(result.forward, result.up), 0)
            approximatelyEqual(dot(result.forward, result.right), 0)
            approximatelyEqual(dot(result.up, result.right), 0)
        }
    })

    test(`${camera}: camera handedness is preserved`, () => {
        for (const angle of angles) {
            const result = rotateImageBasis(nativeBasis, angle)

            assertVector(
                cross(result.forward, result.up),
                result.right
            )
        }
    })
}

test('Reject missing basis', () => {
    assert.equal(rotateImageBasis(null, 90), null)
})

test('Reject invalid rotation', () => {
    for (const angle of [null, NaN, Infinity, undefined]) {
        assert.equal(rotateImageBasis(basis, angle), null)
    }
})

test('Reject incomplete basis', () => {
    assert.equal(
        rotateImageBasis({ forward: basis.forward }, 90),
        null
    )
})

test('Reject invalid vector components', () => {
    assert.equal(
        rotateImageBasis({
            ...basis,
            up: { x: NaN, y: 0, z: 1 }
        }, 90),
        null
    )
})
