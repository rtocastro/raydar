
import test from 'node:test'
import assert from 'node:assert/strict'

import {
    getCameraOrientationBasis,
    getCameraDirectionVector
} from './cameraGeometry.js'

const EPSILON = 0.000001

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
    return a.x * b.x + a.y * b.y + a.z * b.z
}

function cross(a, b) {
    return {
        x: a.y * b.z - a.z * b.y,
        y: a.z * b.x - a.x * b.z,
        z: a.x * b.y - a.y * b.x
    }
}

test('Rear camera upright basis', () => {
    const basis = getCameraOrientationBasis(0, 90, 0)

    assertVector(basis.forward, { x: 0, y: 1, z: 0 })
    assertVector(basis.up, { x: 0, y: 0, z: 1 })
    assertVector(basis.right, { x: 1, y: 0, z: 0 })
})

test('Front camera upright basis', () => {
    const basis = getCameraOrientationBasis(
        0, 90, 0, 'user'
    )

    assertVector(basis.forward, { x: 0, y: -1, z: 0 })
    assertVector(basis.up, { x: 0, y: 0, z: 1 })
    assertVector(basis.right, { x: -1, y: 0, z: 0 })
})

test('Rear camera flat facing downward', () => {
    const basis = getCameraOrientationBasis(0, 0, 0)

    assertVector(basis.forward, { x: 0, y: 0, z: -1 })
    assertVector(basis.up, { x: 0, y: 1, z: 0 })
    assertVector(basis.right, { x: 1, y: 0, z: 0 })
})

test('Front camera flat facing overhead', () => {
    const basis = getCameraOrientationBasis(
        0, 0, 0, 'user'
    )

    assertVector(basis.forward, { x: 0, y: 0, z: 1 })
    assertVector(basis.up, { x: 0, y: 1, z: 0 })
    assertVector(basis.right, { x: -1, y: 0, z: 0 })
})

test('Rear camera rotated 90 degrees around vertical axis', () => {
    const basis = getCameraOrientationBasis(90, 90, 0)

    assertVector(basis.forward, { x: -1, y: 0, z: 0 })
    assertVector(basis.up, { x: 0, y: 0, z: 1 })
    assertVector(basis.right, { x: 0, y: 1, z: 0 })
})

const orientations = [
    [0, 90, 0],
    [90, 90, 0],
    [180, 90, 0],
    [270, 90, 0],
    [0, 135, 0],
    [0, 45, 0],
    [35, 72, 18],
    [120, -45, -30],
    [359, 110, 60],
    [0, 0, 0]
]

for (const camera of ['environment', 'user']) {
    test(`${camera}: all vectors have unit length`, () => {
        for (const [a, b, g] of orientations) {
            const basis = getCameraOrientationBasis(
                a, b, g, camera
            )

            approximatelyEqual(length(basis.forward), 1)
            approximatelyEqual(length(basis.up), 1)
            approximatelyEqual(length(basis.right), 1)
        }
    })

    test(`${camera}: all vectors are perpendicular`, () => {
        for (const [a, b, g] of orientations) {
            const basis = getCameraOrientationBasis(
                a, b, g, camera
            )

            approximatelyEqual(dot(basis.forward, basis.up), 0)
            approximatelyEqual(dot(basis.forward, basis.right), 0)
            approximatelyEqual(dot(basis.up, basis.right), 0)
        }
    })

    test(`${camera}: correct camera basis handedness`, () => {
        for (const [a, b, g] of orientations) {
            const basis = getCameraOrientationBasis(
                a, b, g, camera
            )

            assertVector(
                cross(basis.forward, basis.up),
                basis.right
            )
        }
    })

    test(`${camera}: forward matches existing direction engine`, () => {
        for (const [a, b, g] of orientations) {
            const basis = getCameraOrientationBasis(
                a, b, g, camera
            )

            assertVector(
                basis.forward,
                getCameraDirectionVector(a, b, g, camera)
            )
        }
    })
}

test('Reject invalid alpha', () => {
    assert.equal(
        getCameraOrientationBasis(null, 90, 0),
        null
    )
})

test('Reject invalid beta', () => {
    assert.equal(
        getCameraOrientationBasis(0, NaN, 0),
        null
    )
})

test('Reject invalid gamma', () => {
    assert.equal(
        getCameraOrientationBasis(0, 90, Infinity),
        null
    )
})

test('Reject unsupported camera', () => {
    assert.equal(
        getCameraOrientationBasis(0, 90, 0, 'unknown'),
        null
    )
})
