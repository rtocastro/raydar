
import test from 'node:test'
import assert from 'node:assert/strict'
import { getSkyFootprint } from './skyFootprint.js'

const northBasis = {
    forward: { x: 0, y: 1, z: 0 },
    up: { x: 0, y: 0, z: 1 },
    right: { x: 1, y: 0, z: 0 }
}

const config = {
    basis: northBasis,
    horizontalFov: 60,
    verticalFov: 40,
    centerX: 0,
    centerY: 0,
    radius: 1,
    samplesPerEdge: 32
}

function tiltedBasis(elevation) {
    const angle = elevation * Math.PI / 180

    return {
        forward: {
            x: 0,
            y: Math.cos(angle),
            z: Math.sin(angle)
        },
        up: {
            x: 0,
            y: -Math.sin(angle),
            z: Math.cos(angle)
        },
        right: { x: 1, y: 0, z: 0 }
    }
}

function checkInside(points, cx = 0, cy = 0, radius = 1) {
    assert.ok(Array.isArray(points))
    assert.ok(points.length > 0)

    for (const point of points) {
        assert.ok(Number.isFinite(point.x))
        assert.ok(Number.isFinite(point.y))

        assert.ok(
            Math.hypot(point.x - cx, point.y - cy)
                <= radius + 0.000001
        )
    }
}

test('Horizon-facing photograph produces coverage', () => {
    const points = getSkyFootprint(config)

    assert.ok(points.length > 0)
})

test('Clipped footprint stays inside hemisphere', () => {
    checkInside(getSkyFootprint(config))
})

test('Horizon clipping reaches outer boundary', () => {
    const points = getSkyFootprint(config)

    assert.ok(points.some(point =>
        Math.abs(Math.hypot(point.x, point.y) - 1)
            < 0.000001
    ))
})

test('North-facing footprint stays in northern half', () => {
    const points = getSkyFootprint(config)

    assert.ok(points.every(point => point.y < 0))
})

test('North-crossing footprint spans both sides of north', () => {
    const points = getSkyFootprint(config)

    assert.ok(points.some(point => point.x < 0))
    assert.ok(points.some(point => point.x > 0))
})

test('Entirely above-horizon photograph is retained', () => {
    const points = getSkyFootprint({
        ...config,
        basis: tiltedBasis(45)
    })

    checkInside(points)

    assert.ok(points.every(point =>
        Math.hypot(point.x, point.y) < 1
    ))
})

test('Entirely below-horizon photograph returns empty coverage', () => {
    const points = getSkyFootprint({
        ...config,
        basis: tiltedBasis(-45)
    })

    assert.deepEqual(points, [])
})

test('Partially below-horizon photograph is clipped', () => {
    const points = getSkyFootprint({
        ...config,
        basis: tiltedBasis(-10)
    })

    checkInside(points)

    assert.ok(points.some(point =>
        Math.abs(Math.hypot(point.x, point.y) - 1)
            < 0.000001
    ))
})

test('Overhead photograph surrounds zenith', () => {
    const points = getSkyFootprint({
        ...config,
        basis: tiltedBasis(90)
    })

    checkInside(points)

    assert.ok(points.some(point => point.x < 0))
    assert.ok(points.some(point => point.x > 0))
    assert.ok(points.some(point => point.y < 0))
    assert.ok(points.some(point => point.y > 0))
})

test('South-facing photograph stays in southern half', () => {
    const points = getSkyFootprint({
        ...config,
        basis: {
            forward: { x: 0, y: -1, z: 0 },
            up: { x: 0, y: 0, z: 1 },
            right: { x: -1, y: 0, z: 0 }
        }
    })

    checkInside(points)

    assert.ok(points.every(point => point.y > 0))
})

test('East-facing photograph stays in eastern half', () => {
    const points = getSkyFootprint({
        ...config,
        basis: {
            forward: { x: 1, y: 0, z: 0 },
            up: { x: 0, y: 0, z: 1 },
            right: { x: 0, y: -1, z: 0 }
        }
    })

    checkInside(points)

    assert.ok(points.every(point => point.x > 0))
})

test('West-facing photograph stays in western half', () => {
    const points = getSkyFootprint({
        ...config,
        basis: {
            forward: { x: -1, y: 0, z: 0 },
            up: { x: 0, y: 0, z: 1 },
            right: { x: 0, y: 1, z: 0 }
        }
    })

    checkInside(points)

    assert.ok(points.every(point => point.x < 0))
})

test('Custom hemisphere center and radius', () => {
    const points = getSkyFootprint({
        ...config,
        centerX: 170,
        centerY: 170,
        radius: 130
    })

    checkInside(points, 170, 170, 130)
})

test('Four edges produce 128 boundary samples', () => {
    const points = getSkyFootprint({
        ...config,
        basis: tiltedBasis(45)
    })

    assert.equal(points.length, 128)
})

test('Custom boundary sampling density', () => {
    const points = getSkyFootprint({
        ...config,
        basis: tiltedBasis(45),
        samplesPerEdge: 8
    })

    assert.equal(points.length, 32)
})

test('Reject invalid sampling density', () => {
    for (const samples of [0, -1, 1.5, 361, NaN]) {
        assert.equal(getSkyFootprint({
            ...config,
            samplesPerEdge: samples
        }), null)
    }
})

test('Reject missing geographic basis', () => {
    assert.equal(getSkyFootprint({
        ...config,
        basis: null
    }), null)
})

test('Reject invalid horizontal FOV', () => {
    assert.equal(getSkyFootprint({
        ...config,
        horizontalFov: 0
    }), null)
})

test('Reject invalid vertical FOV', () => {
    assert.equal(getSkyFootprint({
        ...config,
        verticalFov: 180
    }), null)
})

test('Reject invalid hemisphere radius', () => {
    assert.equal(getSkyFootprint({
        ...config,
        radius: -1
    }), null)
})

test('Reject missing configuration', () => {
    assert.equal(getSkyFootprint(), null)
})
