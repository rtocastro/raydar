
import test from 'node:test'
import assert from 'node:assert/strict'

import {
    getExperimentalImageRotation,
    rotateImageBasis
} from './imageOrientation.js'

import {
    getCameraOrientationBasis
} from './cameraGeometry.js'

import { getCameraRoll } from './cameraRoll.js'

const EPSILON = 0.000001

const portrait = {
    imageWidth: 720,
    imageHeight: 1280
}

const landscape = {
    imageWidth: 1280,
    imageHeight: 720
}

function getRotation(camera, screenAngle, dimensions) {
    return getExperimentalImageRotation({
        camera,
        screenAngle,
        ...dimensions,
        useExperimentalMapping: true
    })
}

test('Rear portrait requires zero correction', () => {
    assert.equal(
        getRotation('environment', 0, portrait),
        0
    )
})

test('Rear landscape at 90 degrees', () => {
    assert.equal(
        getRotation('environment', 90, landscape),
        90
    )
})

test('Rear landscape at 270 degrees', () => {
    assert.equal(
        getRotation('environment', 270, landscape),
        270
    )
})

test('Front portrait requires zero correction', () => {
    assert.equal(
        getRotation('user', 0, portrait),
        0
    )
})

test('Front landscape at 90 degrees', () => {
    assert.equal(
        getRotation('user', 90, landscape),
        270
    )
})

test('Front landscape at 270 degrees', () => {
    assert.equal(
        getRotation('user', 270, landscape),
        90
    )
})

test('Negative screen angle is normalized', () => {
    assert.equal(
        getRotation('environment', -90, landscape),
        270
    )
})

test('Full screen rotation is normalized', () => {
    assert.equal(
        getRotation('environment', 360, portrait),
        0
    )
})

test('Experimental mapping is disabled by default', () => {
    assert.equal(
        getExperimentalImageRotation({
            camera: 'environment',
            screenAngle: 0,
            ...portrait
        }),
        null
    )
})

test('Reject explicitly disabled mapping', () => {
    assert.equal(
        getExperimentalImageRotation({
            camera: 'environment',
            screenAngle: 0,
            ...portrait,
            useExperimentalMapping: false
        }),
        null
    )
})

test('Reject unknown camera', () => {
    assert.equal(
        getRotation('unknown', 0, portrait),
        null
    )
})

test('Reject upside-down portrait', () => {
    assert.equal(
        getRotation('environment', 180, portrait),
        null
    )
})

test('Reject unsupported screen angles', () => {
    for (const angle of [45, 135, 225, 315]) {
        assert.equal(
            getRotation('environment', angle, landscape),
            null
        )
    }
})

test('Reject invalid screen angles', () => {
    for (const angle of [null, undefined, NaN, Infinity]) {
        assert.equal(
            getRotation('environment', angle, portrait),
            null
        )
    }
})

test('Reject portrait angle with landscape dimensions', () => {
    assert.equal(
        getRotation('environment', 0, landscape),
        null
    )
})

test('Reject landscape angle with portrait dimensions', () => {
    for (const angle of [90, 270]) {
        assert.equal(
            getRotation('environment', angle, portrait),
            null
        )
    }
})

test('Reject square images', () => {
    assert.equal(
        getRotation('environment', 0, {
            imageWidth: 720,
            imageHeight: 720
        }),
        null
    )
})

test('Reject invalid image dimensions', () => {
    for (const width of [0, -720, NaN, Infinity, null]) {
        assert.equal(
            getRotation('environment', 0, {
                imageWidth: width,
                imageHeight: 1280
            }),
            null
        )
    }
})

test('Reject missing configuration', () => {
    assert.equal(
        getExperimentalImageRotation(),
        null
    )
})

for (const camera of ['environment', 'user']) {
    test(`${camera}: correction preserves forward direction`, () => {
        const basis = getCameraOrientationBasis(
            35, 72, 18, camera
        )

        for (const angle of [90, 270]) {
            const correction = getRotation(
                camera, angle, landscape
            )

            const corrected = rotateImageBasis(
                basis, correction
            )

            assert.deepEqual(
                corrected.forward,
                basis.forward
            )
        }
    })

    test(`${camera}: simulated landscape roll correction`, () => {
        const levelBasis = getCameraOrientationBasis(
            0, 90, 0, camera
        )

        for (const angle of [90, 270]) {
            const correction = getRotation(
                camera, angle, landscape
            )

            const simulatedNativeBasis = rotateImageBasis(
                levelBasis, -correction
            )

            const correctedBasis = rotateImageBasis(
                simulatedNativeBasis, correction
            )

            assert.ok(
                Math.abs(getCameraRoll(correctedBasis)) < EPSILON
            )
        }
    })
}
