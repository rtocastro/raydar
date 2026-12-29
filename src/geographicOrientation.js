
import {
    rotateVectorToGeographic
} from './geographicDirection.js'

export function getGeographicOrientationBasis(
    basis,
    northOffset
) {
    if (
        !basis ||
        !Number.isFinite(northOffset)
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

    const geographicForward =
        rotateVectorToGeographic(
            forward,
            northOffset
        )

    const geographicUp =
        rotateVectorToGeographic(
            up,
            northOffset
        )

    const geographicRight =
        rotateVectorToGeographic(
            right,
            northOffset
        )

    if (
        !geographicForward ||
        !geographicUp ||
        !geographicRight
    ) {
        return null
    }

    return {
        forward: geographicForward,
        up: geographicUp,
        right: geographicRight
    }
}
