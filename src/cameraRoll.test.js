
import test from 'node:test'
import assert from 'node:assert/strict'

import { getCameraRoll } from './cameraRoll.js'
import { rotateImageBasis } from './imageOrientation.js'
import { getCameraOrientationBasis } from './cameraGeometry.js'
import { getGeographicOrientationBasis } from './geographicOrientation.js'

const EPSILON = 0.000001

const levelBasis = {
    forward: { x: 0, y: 1, z: 0 },
    up: { x: 0, y: 0, z: 1 },
    right: { x: 1, y: 0, z: 0 }
}

function approximatelyEqual(actual, expected) {
    assert.ok(
        Math.abs(actual - expected) < EPSILON,
        `Expected ${actual} to equal ${expected}`
    )
}

test('Level camera has zero roll', () => {
    assert.equal(getCameraRoll(levelBasis), 0)
})

for (const angle of [15, 30, 45, 90, 135]) {
    test(`Clockwise rotation of ${angle} degrees`, () => {
        const rotated = rotateImageBasis(levelBasis, angle)

        approximatelyEqual(
            getCameraRoll(rotated),
            angle
        )
    })
}

for (const angle of [-15, -30, -45, -90, -135]) {
    test(`Counterclockwise rotation of ${angle} degrees`, () => {
        const rotated = rotateImageBasis(levelBasis, angle)

        approximatelyEqual(
            getCameraRoll(rotated),
            angle
        )
    })
}

test('Upside-down camera has 180 degree roll', () => {
    const rotated = rotateImageBasis(levelBasis, 180)

    approximatelyEqual(
        Math.abs(getCameraRoll(rotated)),
        180
    )
})

test('Full rotation returns to zero roll', () => {
    const rotated = rotateImageBasis(levelBasis, 360)

    approximatelyEqual(getCameraRoll(rotated), 0)
})

test('270 degree rotation wraps to negative 90', () => {
    const rotated = rotateImageBasis(levelBasis, 270)

    approximatelyEqual(getCameraRoll(rotated), -90)
})

test('Upward-facing camera can remain level', () => {
    const basis = getCameraOrientationBasis(
        0, 135, 0, 'environment'
    )

    approximatelyEqual(getCameraRoll(basis), 0)
})

test('Downward-facing camera can remain level', () => {
    const basis = getCameraOrientationBasis(
        0, 45, 0, 'environment'
    )

    approximatelyEqual(getCameraRoll(basis), 0)
})

test('Upward-facing camera with 30 degree roll', () => {
    const basis = getCameraOrientationBasis(
        0, 135, 0, 'environment'
    )

    const rotated = rotateImageBasis(basis, 30)

    approximatelyEqual(getCameraRoll(rotated), 30)
})

test('Downward-facing camera with negative 45 degree roll', () => {
    const basis = getCameraOrientationBasis(
        0, 45, 0, 'environment'
    )

    const rotated = rotateImageBasis(basis, -45)

    approximatelyEqual(getCameraRoll(rotated), -45)
})

test('Front camera upright has zero roll', () => {
    const basis = getCameraOrientationBasis(
        0, 90, 0, 'user'
    )

    approximatelyEqual(getCameraRoll(basis), 0)
})

test('Front camera rotated 30 degrees', () => {
    const basis = getCameraOrientationBasis(
        0, 90, 0, 'user'
    )

    const rotated = rotateImageBasis(basis, 30)

    approximatelyEqual(getCameraRoll(rotated), 30)
})

test('Geographic north offset does not change roll', () => {
    const rotated = rotateImageBasis(levelBasis, 35)

    for (const offset of [0, 45, 90, 180, 270, 360]) {
        const geographic = getGeographicOrientationBasis(
            rotated,
            offset
        )

        approximatelyEqual(
            getCameraRoll(geographic),
            35
        )
    }
})

test('Directly overhead camera has undefined roll', () => {
    const basis = getCameraOrientationBasis(
        0, 0, 0, 'user'
    )

    assert.equal(getCameraRoll(basis), null)
})

test('Directly downward camera has undefined roll', () => {
    const basis = getCameraOrientationBasis(
        0, 0, 0, 'environment'
    )

    assert.equal(getCameraRoll(basis), null)
})

test('Rotated overhead camera still has undefined roll', () => {
    const basis = getCameraOrientationBasis(
        0, 0, 0, 'user'
    )

    const rotated = rotateImageBasis(basis, 45)

    assert.equal(getCameraRoll(rotated), null)
})

test('Reject missing basis', () => {
    assert.equal(getCameraRoll(null), null)
})

test('Reject incomplete basis', () => {
    assert.equal(
        getCameraRoll({
            forward: levelBasis.forward
        }),
        null
    )
})

test('Reject invalid vector components', () => {
    assert.equal(
        getCameraRoll({
            ...levelBasis,
            up: { x: NaN, y: 0, z: 1 }
        }),
        null
    )
})

test('Reject zero-length vector', () => {
    assert.equal(
        getCameraRoll({
            ...levelBasis,
            up: { x: 0, y: 0, z: 0 }
        }),
        null
    )
})

test('Reject non-perpendicular vectors', () => {
    assert.equal(
        getCameraRoll({
            ...levelBasis,
            up: { x: 0, y: 1, z: 1 }
        }),
        null
    )
})

test('Roll calculation does not mutate basis', () => {
    const original = JSON.stringify(levelBasis)

    getCameraRoll(levelBasis)

    assert.equal(JSON.stringify(levelBasis), original)
})
