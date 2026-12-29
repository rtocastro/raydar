
export function rotateImageBasis(
    basis,
    rotationDegrees
) {
    if (
        !basis ||
        !Number.isFinite(rotationDegrees)
    ) {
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

    const angle = rotationDegrees * Math.PI / 180

    const cos = Math.cos(angle)
    const sin = Math.sin(angle)

    return {
        forward: { ...forward },

        up: {
            x: up.x * cos + right.x * sin,
            y: up.y * cos + right.y * sin,
            z: up.z * cos + right.z * sin
        },

        right: {
            x: right.x * cos - up.x * sin,
            y: right.y * cos - up.y * sin,
            z: right.z * cos - up.z * sin
        }
    }
}
