
import { projectImagePoint } from './imageProjection.js'
import { getGeographicAngles } from './geographicDirection.js'

const IMAGE_POINTS = {
    center: { x: 0.5, y: 0.5 },
    topLeft: { x: 0, y: 0 },
    topRight: { x: 1, y: 0 },
    bottomLeft: { x: 0, y: 1 },
    bottomRight: { x: 1, y: 1 }
}

export function getImageFootprint({
    basis,
    horizontalFov,
    verticalFov
} = {}) {
    const footprint = {}

    for (const [name, point] of Object.entries(IMAGE_POINTS)) {
        const directionVector = projectImagePoint({
            x: point.x,
            y: point.y,
            basis,
            horizontalFov,
            verticalFov
        })

        if (!directionVector) return null

        const angles = getGeographicAngles(directionVector)

        if (!angles) return null

        footprint[name] = {
            x: point.x,
            y: point.y,
            directionVector,
            azimuth: angles.azimuth,
            elevation: angles.elevation
        }
    }

    return footprint
}
