
import test from 'node:test'
import assert from 'node:assert/strict'

import {
    calculateMeasuredFov,
    horizontalToVerticalFov,
    verticalToHorizontalFov,
    calculateDiagonalFov
} from './cameraIntrinsics.js'

function approximatelyEqual(actual, expected, tolerance = 0.001) {
    assert.ok(
        Number.isFinite(actual) &&
        Math.abs(actual - expected) <= tolerance,
        `Expected ${expected}, received ${actual}`
    )
}

test('Measured FOV: 90 degrees', () => {
    approximatelyEqual(
        calculateMeasuredFov(200, 100),
        90
    )
})

test('Measured FOV: 60 degrees', () => {
    approximatelyEqual(
        calculateMeasuredFov(200 / Math.sqrt(3), 100),
        60
    )
})

test('Measured FOV: 45 degrees', () => {
    approximatelyEqual(
        calculateMeasuredFov(
            200 * Math.tan(Math.PI / 8),
            100
        ),
        45
    )
})

test('Landscape horizontal to vertical FOV', () => {
    approximatelyEqual(
        horizontalToVerticalFov(90, 16 / 9),
        58.7155
    )
})

test('Landscape vertical to horizontal FOV', () => {
    approximatelyEqual(
        verticalToHorizontalFov(58.7155, 16 / 9),
        90
    )
})

test('Portrait horizontal to vertical FOV', () => {
    approximatelyEqual(
        horizontalToVerticalFov(58.7155, 9 / 16),
        90
    )
})

test('Portrait vertical to horizontal FOV', () => {
    approximatelyEqual(
        verticalToHorizontalFov(90, 9 / 16),
        58.7155
    )
})

test('Square image has equal horizontal and vertical FOV', () => {
    approximatelyEqual(
        horizontalToVerticalFov(70, 1),
        70
    )
})

test('FOV conversion round trip', () => {
    const vertical = horizontalToVerticalFov(75, 16 / 9)

    approximatelyEqual(
        verticalToHorizontalFov(vertical, 16 / 9),
        75
    )
})

test('Diagonal FOV for a square image', () => {
    approximatelyEqual(
        calculateDiagonalFov(90, 90),
        109.4712
    )
})

test('Diagonal FOV remains unchanged after rotation', () => {
    approximatelyEqual(
        calculateDiagonalFov(90, 58.7155),
        calculateDiagonalFov(58.7155, 90)
    )
})

test('Reject invalid physical measurements', () => {
    assert.equal(calculateMeasuredFov(0, 100), null)
    assert.equal(calculateMeasuredFov(100, 0), null)
    assert.equal(calculateMeasuredFov(-100, 100), null)
    assert.equal(calculateMeasuredFov(100, -100), null)
    assert.equal(calculateMeasuredFov(NaN, 100), null)
    assert.equal(calculateMeasuredFov(100, Infinity), null)
})

test('Reject invalid field-of-view angles', () => {
    assert.equal(horizontalToVerticalFov(0, 1), null)
    assert.equal(horizontalToVerticalFov(180, 1), null)
    assert.equal(verticalToHorizontalFov(-45, 1), null)
    assert.equal(calculateDiagonalFov(90, 180), null)
})

test('Reject invalid aspect ratios', () => {
    assert.equal(horizontalToVerticalFov(90, 0), null)
    assert.equal(horizontalToVerticalFov(90, -1), null)
    assert.equal(verticalToHorizontalFov(60, NaN), null)
    assert.equal(verticalToHorizontalFov(60, Infinity), null)
})
