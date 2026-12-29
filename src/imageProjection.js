
const DEG_TO_RAD = Math.PI / 180

function isValidVector(vector) {
    return (
        vector &&
        [vector.x, vector.y, vector.z].every(Number.isFinite)
    )
}

export function projectImagePoint({
    x,
    y,
    horizontalFov,
    verticalFov,
    basis
} = {}) {
    if (![x, y, horizontalFov, verticalFov].every(Number.isFinite)) {
        return null
    }

    if (x < 0 || x > 1 || y < 0 || y > 1) {
        return null
    }

    if (
        horizontalFov <= 0 ||
        horizontalFov >= 180 ||
        verticalFov <= 0 ||
        verticalFov >= 180
    ) {
        return null
    }

    if (
        !basis ||
        ![basis.forward, basis.up, basis.right].every(isValidVector)
    ) {
        return null
    }

    const horizontalScale = Math.tan(
        horizontalFov * DEG_TO_RAD / 2
    )

    const verticalScale = Math.tan(
        verticalFov * DEG_TO_RAD / 2
    )

    const horizontalOffset = (2 * x - 1) * horizontalScale
    const verticalOffset = (1 - 2 * y) * verticalScale

    const { forward, up, right } = basis

    const direction = {
        x: forward.x +
            right.x * horizontalOffset +
            up.x * verticalOffset,

        y: forward.y +
            right.y * horizontalOffset +
            up.y * verticalOffset,

        z: forward.z +
            right.z * horizontalOffset +
            up.z * verticalOffset
    }

    const magnitude = Math.hypot(
        direction.x,
        direction.y,
        direction.z
    )

    if (!Number.isFinite(magnitude) || magnitude === 0) {
        return null
    }

    return {
        x: direction.x / magnitude,
        y: direction.y / magnitude,
        z: direction.z / magnitude
    }
}
