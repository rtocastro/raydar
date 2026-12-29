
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


export function getExperimentalImageRotation({
    camera,
    screenAngle,
    imageWidth,
    imageHeight,
    useExperimentalMapping = false
} = {}) {

    if (!useExperimentalMapping) {
        return null
    }

    if (!['environment', 'user'].includes(camera)) {
        return null
    }

    if (
        !Number.isFinite(screenAngle) ||
        !Number.isFinite(imageWidth) ||
        !Number.isFinite(imageHeight) ||
        imageWidth <= 0 ||
        imageHeight <= 0
    ) {
        return null
    }

    const angle =
        ((screenAngle % 360) + 360) % 360

    const isPortrait = imageHeight > imageWidth
    const isLandscape = imageWidth > imageHeight

    if (angle === 0 && isPortrait) {
        return 0
    }

    if (
        (angle === 90 || angle === 270) &&
        isLandscape
    ) {
        const rotation = camera === 'environment'
            ? angle
            : -angle

        return ((rotation % 360) + 360) % 360
    }

    return null
}

