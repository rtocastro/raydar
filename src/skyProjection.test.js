
import test from 'node:test'
import assert from 'node:assert/strict'
import { projectSkyPoint } from './skyProjection.js'

function near(actual, expected) {
    assert.ok(
        Math.abs(actual - expected) < 0.000001,
        `Expected ${expected}, received ${actual}`
    )
}

function checkPoint(actual, expected) {
    assert.ok(actual)
    near(actual.x, expected.x)
    near(actual.y, expected.y)
}

function project(azimuth, elevation, overrides = {}) {
    return projectSkyPoint({
        azimuth,
        elevation,
        ...overrides
    })
}

test('North horizon maps to top', () => {
    checkPoint(project(0, 0), { x: 0, y: -1 })
})

test('East horizon maps to right', () => {
    checkPoint(project(90, 0), { x: 1, y: 0 })
})

test('South horizon maps to bottom', () => {
    checkPoint(project(180, 0), { x: 0, y: 1 })
})

test('West horizon maps to left', () => {
    checkPoint(project(270, 0), { x: -1, y: 0 })
})

test('Northeast horizon maps diagonally', () => {
    const diagonal = 1 / Math.sqrt(2)

    checkPoint(project(45, 0), {
        x: diagonal,
        y: -diagonal
    })
})

test('30 degree elevation maps to correct ring', () => {
    checkPoint(project(0, 30), {
        x: 0,
        y: -2 / 3
    })
})

test('60 degree elevation maps to correct ring', () => {
    checkPoint(project(0, 60), {
        x: 0,
        y: -1 / 3
    })
})

test('45 degree elevation maps halfway to center', () => {
    checkPoint(project(90, 45), {
        x: 0.5,
        y: 0
    })
})

test('Zenith maps to center regardless of azimuth', () => {
    for (const azimuth of [0, 90, 180, 270]) {
        checkPoint(project(azimuth, 90), {
            x: 0,
            y: 0
        })
    }
})

test('Zenith accepts undefined azimuth', () => {
    checkPoint(project(null, 90), { x: 0, y: 0 })
    checkPoint(project(undefined, 90), { x: 0, y: 0 })
})

test('Azimuth wraps at 360 degrees', () => {
    checkPoint(project(360, 0), project(0, 0))
    checkPoint(project(450, 0), project(90, 0))
})

test('Negative azimuth wraps correctly', () => {
    checkPoint(project(-90, 0), project(270, 0))
})

test('Custom hemisphere radius', () => {
    checkPoint(project(90, 0, {
        radius: 100
    }), {
        x: 100,
        y: 0
    })
})

test('Custom hemisphere center', () => {
    checkPoint(project(0, 0, {
        centerX: 170,
        centerY: 170,
        radius: 130
    }), {
        x: 170,
        y: 40
    })
})

test('Custom hemisphere zenith', () => {
    checkPoint(project(null, 90, {
        centerX: 170,
        centerY: 170,
        radius: 130
    }), {
        x: 170,
        y: 170
    })
})

test('Valid sky points remain inside hemisphere', () => {
    for (let azimuth = 0; azimuth < 360; azimuth += 15) {
        for (let elevation = 0; elevation <= 90; elevation += 5) {
            const point = project(azimuth, elevation)

            assert.ok(
                Math.hypot(point.x, point.y) <= 1.000001
            )
        }
    }
})

test('Reject below-horizon points', () => {
    assert.equal(project(180, -1), null)
    assert.equal(project(180, -90), null)
})

test('Reject elevation above zenith', () => {
    assert.equal(project(180, 91), null)
})

test('Reject invalid elevation', () => {
    for (const elevation of [NaN, Infinity, null]) {
        assert.equal(project(180, elevation), null)
    }
})

test('Reject invalid azimuth outside zenith', () => {
    for (const azimuth of [NaN, Infinity, null, undefined]) {
        assert.equal(project(azimuth, 45), null)
    }
})

test('Reject invalid radius', () => {
    for (const radius of [0, -1, NaN, Infinity]) {
        assert.equal(project(0, 0, { radius }), null)
    }
})

test('Reject invalid center coordinates', () => {
    assert.equal(project(0, 0, {
        centerX: NaN
    }), null)

    assert.equal(project(0, 0, {
        centerY: Infinity
    }), null)
})

test('Reject missing configuration', () => {
    assert.equal(projectSkyPoint(), null)
})
