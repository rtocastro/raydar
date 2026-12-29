
const RAD_TO_DEG = 180 / Math.PI
const EPSILON = 0.000001

function dot(a, b) {
    return (
        a.x * b.x +
        a.y * b.y +
        a.z * b.z
    )
}

function normalize(vector) {
    const length = Math.hypot(
        vector.x,
        vector.y,
        vector.z
    )

    if (
        !Number.isFinite(length) ||
        length < EPSILON
    ) {
        return null
    }

    return {
        x: vector.x / length,
        y: vector.y / length,
        z: vector.z / length
    }
}

export function getCameraRoll(basis) {
    if (!basis) {
        return null
    }

    const { forward, up, right } = basis

    if (
        ![forward, up, right].every(vector =>
            vector &&
            [vector.x, vector.y, vector.z]
                .every(Number.isFinite)
        )
    ) {
        return null
    }

    const f = normalize(forward)
    const u = normalize(up)
    const r = normalize(right)

    if (!f || !u || !r) {
        return null
    }

    if (
        Math.abs(dot(f, u)) > EPSILON ||
        Math.abs(dot(f, r)) > EPSILON ||
        Math.abs(dot(u, r)) > EPSILON
    ) {
        return null
    }

    const worldUp = {
        x: 0,
        y: 0,
        z: 1
    }

    const projection = dot(worldUp, f)

    const referenceUp = normalize({
        x: worldUp.x - projection * f.x,
        y: worldUp.y - projection * f.y,
        z: worldUp.z - projection * f.z
    })

    if (!referenceUp) {
        return null
    }

    const roll = Math.atan2(
        -dot(referenceUp, r),
        dot(referenceUp, u)
    ) * RAD_TO_DEG

    return Math.abs(roll) < EPSILON
        ? 0
        : roll
}
