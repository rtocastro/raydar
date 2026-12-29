
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { projectImagePoint } from './imageProjection.js'

const basis = {
    forward: { x: 0, y: 1, z: 0 },
    up: { x: 0, y: 0, z: 1 },
    right: { x: 1, y: 0, z: 0 }
}

const config = {
    horizontalFov: 90,
    verticalFov: 90,
    basis
}

function project(x, y, overrides = {}) {
    return projectImagePoint({
        ...config,
        x,
        y,
        ...overrides
    })
}

function approximately(actual, expected) {
    assert.ok(
        Math.abs(actual - expected) < 0.000001,
        `Expected ${expected}, received ${actual}`
    )
}

function checkVector(actual, expected) {
    assert.ok(actual)
    approximately(actual.x, expected.x)
    approximately(actual.y, expected.y)
    approximately(actual.z, expected.z)
}

const half = 1 / Math.sqrt(2)
const corner = 1 / Math.sqrt(3)

test('Center matches camera forward direction', () => {
    checkVector(project(0.5, 0.5), {
        x: 0, y: 1, z: 0
    })
})

test('Left edge points left', () => {
    checkVector(project(0, 0.5), {
        x: -half, y: half, z: 0
    })
})

test('Right edge points right', () => {
    checkVector(project(1, 0.5), {
        x: half, y: half, z: 0
    })
})

test('Top edge points upward', () => {
    checkVector(project(0.5, 0), {
        x: 0, y: half, z: half
    })
})

test('Bottom edge points downward', () => {
    checkVector(project(0.5, 1), {
        x: 0, y: half, z: -half
    })
})

test('Top-left corner', () => {
    checkVector(project(0, 0), {
        x: -corner, y: corner, z: corner
    })
})

test('Top-right corner', () => {
    checkVector(project(1, 0), {
        x: corner, y: corner, z: corner
    })
})

test('Bottom-left corner', () => {
    checkVector(project(0, 1), {
        x: -corner, y: corner, z: -corner
    })
})

test('Bottom-right corner', () => {
    checkVector(project(1, 1), {
        x: corner, y: corner, z: -corner
    })
})

test('Projected directions are unit vectors', () => {
    for (const x of [0, 0.25, 0.5, 0.75, 1]) {
        for (const y of [0, 0.25, 0.5, 0.75, 1]) {
            const ray = project(x, y)

            approximately(
                Math.hypot(ray.x, ray.y, ray.z),
                1
            )
        }
    }
})

test('Different horizontal and vertical FOVs', () => {
    const ray = project(1, 0, {
        horizontalFov: 60,
        verticalFov: 40
    })

    approximately(
        ray.x / ray.y,
        Math.tan(Math.PI / 6)
    )

    approximately(
        ray.z / ray.y,
        Math.tan(Math.PI / 9)
    )
})

test('East-facing camera projection', () => {
    checkVector(project(0.5, 0.5, {
        basis: {
            forward: { x: 1, y: 0, z: 0 },
            up: { x: 0, y: 0, z: 1 },
            right: { x: 0, y: -1, z: 0 }
        }
    }), {
        x: 1, y: 0, z: 0
    })
})

test('Overhead camera projection', () => {
    checkVector(project(0.5, 0.5, {
        basis: {
            forward: { x: 0, y: 0, z: 1 },
            up: { x: 0, y: 1, z: 0 },
            right: { x: -1, y: 0, z: 0 }
        }
    }), {
        x: 0, y: 0, z: 1
    })
})

test('Reject coordinates outside the image', () => {
    assert.equal(project(-0.1, 0.5), null)
    assert.equal(project(1.1, 0.5), null)
    assert.equal(project(0.5, -0.1), null)
    assert.equal(project(0.5, 1.1), null)
})

test('Reject invalid coordinates', () => {
    assert.equal(project(NaN, 0.5), null)
    assert.equal(project(0.5, Infinity), null)
})

test('Reject invalid field of view', () => {
    for (const fov of [0, -10, 180, 200, NaN]) {
        assert.equal(project(0.5, 0.5, {
            horizontalFov: fov
        }), null)

        assert.equal(project(0.5, 0.5, {
            verticalFov: fov
        }), null)
    }
})

test('Reject missing camera basis', () => {
    assert.equal(project(0.5, 0.5, {
        basis: null
    }), null)
})

test('Reject incomplete camera basis', () => {
    assert.equal(project(0.5, 0.5, {
        basis: { forward: basis.forward }
    }), null)
})

test('Reject invalid vector components', () => {
    assert.equal(project(0.5, 0.5, {
        basis: {
            ...basis,
            forward: { x: NaN, y: 1, z: 0 }
        }
    }), null)
})

test('Reject zero-length projected direction', () => {
    assert.equal(project(0.5, 0.5, {
        basis: {
            ...basis,
            forward: { x: 0, y: 0, z: 0 }
        }
    }), null)
})

test('Reject missing configuration', () => {
    assert.equal(projectImagePoint(), null)
})
