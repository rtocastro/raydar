
import test from 'node:test'
import assert from 'node:assert/strict'
import { getImageFootprint } from './imageFootprint.js'

const northBasis = {
    forward: { x: 0, y: 1, z: 0 },
    up: { x: 0, y: 0, z: 1 },
    right: { x: 1, y: 0, z: 0 }
}

const config = {
    basis: northBasis,
    horizontalFov: 60,
    verticalFov: 40
}

function near(actual, expected, tolerance = 0.000001) {
    assert.ok(Number.isFinite(actual))
    assert.ok(Math.abs(actual - expected) < tolerance)
}

test('Footprint contains all five image points', () => {
    const result = getImageFootprint(config)

    assert.deepEqual(Object.keys(result), [
        'center',
        'topLeft',
        'topRight',
        'bottomLeft',
        'bottomRight'
    ])
})

test('Center points north at the horizon', () => {
    const result = getImageFootprint(config)

    near(result.center.azimuth, 0)
    near(result.center.elevation, 0)
})

test('Top-left corner points northwest and upward', () => {
    const result = getImageFootprint(config)

    near(result.topLeft.azimuth, 330)
    assert.ok(result.topLeft.elevation > 0)
})

test('Top-right corner points northeast and upward', () => {
    const result = getImageFootprint(config)

    near(result.topRight.azimuth, 30)
    assert.ok(result.topRight.elevation > 0)
})

test('Bottom-left corner points northwest and downward', () => {
    const result = getImageFootprint(config)

    near(result.bottomLeft.azimuth, 330)
    assert.ok(result.bottomLeft.elevation < 0)
})

test('Bottom-right corner points northeast and downward', () => {
    const result = getImageFootprint(config)

    near(result.bottomRight.azimuth, 30)
    assert.ok(result.bottomRight.elevation < 0)
})

test('Corner elevations are symmetrical', () => {
    const result = getImageFootprint(config)

    near(result.topLeft.elevation, result.topRight.elevation)
    near(result.bottomLeft.elevation, result.bottomRight.elevation)
    near(result.topLeft.elevation, -result.bottomLeft.elevation)
})

test('All footprint directions are unit vectors', () => {
    const result = getImageFootprint(config)

    for (const point of Object.values(result)) {
        const { x, y, z } = point.directionVector

        near(Math.hypot(x, y, z), 1)
    }
})

test('Image coordinates are preserved', () => {
    const result = getImageFootprint(config)

    assert.equal(result.center.x, 0.5)
    assert.equal(result.center.y, 0.5)
    assert.equal(result.topLeft.x, 0)
    assert.equal(result.topLeft.y, 0)
    assert.equal(result.bottomRight.x, 1)
    assert.equal(result.bottomRight.y, 1)
})

test('East-facing camera footprint', () => {
    const result = getImageFootprint({
        ...config,
        basis: {
            forward: { x: 1, y: 0, z: 0 },
            up: { x: 0, y: 0, z: 1 },
            right: { x: 0, y: -1, z: 0 }
        }
    })

    near(result.center.azimuth, 90)
    near(result.topLeft.azimuth, 60)
    near(result.topRight.azimuth, 120)
})

test('Overhead camera footprint', () => {
    const result = getImageFootprint({
        ...config,
        basis: {
            forward: { x: 0, y: 0, z: 1 },
            up: { x: 0, y: 1, z: 0 },
            right: { x: -1, y: 0, z: 0 }
        }
    })

    near(result.center.elevation, 90)
    assert.equal(result.center.azimuth, null)

    assert.ok(result.topLeft.elevation > 0)
    assert.ok(result.topLeft.elevation < 90)
})

test('Reject missing camera basis', () => {
    assert.equal(
        getImageFootprint({ ...config, basis: null }),
        null
    )
})

test('Reject invalid horizontal FOV', () => {
    assert.equal(
        getImageFootprint({ ...config, horizontalFov: 0 }),
        null
    )
})

test('Reject invalid vertical FOV', () => {
    assert.equal(
        getImageFootprint({ ...config, verticalFov: 180 }),
        null
    )
})

test('Reject missing configuration', () => {
    assert.equal(getImageFootprint(), null)
})
