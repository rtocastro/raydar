
import { projectImagePoint } from './imageProjection.js'
import { getGeographicAngles } from './geographicDirection.js'
import { projectSkyPoint } from './skyProjection.js'

function clipAtHorizon(vertices) {
    const clipped = []

    for (let i = 0; i < vertices.length; i++) {
        const current = vertices[i]
        const next = vertices[(i + 1) % vertices.length]

        const currentInside = current.z >= 0
        const nextInside = next.z >= 0

        if (currentInside) {
            clipped.push(current)
        }

        if (currentInside !== nextInside) {
            const t = current.z / (current.z - next.z)

            clipped.push({
                x: current.x + (next.x - current.x) * t,
                y: current.y + (next.y - current.y) * t,
                z: 0
            })
        }
    }

    return clipped
}

export function getSkyFootprint({
    basis,
    horizontalFov,
    verticalFov,
    centerX = 170,
    centerY = 170,
    radius = 130,
    samplesPerEdge = 32
} = {}) {
    if (
        !Number.isInteger(samplesPerEdge) ||
        samplesPerEdge < 1 ||
        samplesPerEdge > 360
    ) {
        return null
    }

    const corners = [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 1, y: 1 },
        { x: 0, y: 1 }
    ]

    const directions = corners.map(point =>
        projectImagePoint({
            ...point,
            basis,
            horizontalFov,
            verticalFov
        })
    )

    if (directions.some(point => !point)) {
        return null
    }

    const clipped = clipAtHorizon(directions)

    if (clipped.length < 3) {
        return []
    }

    const projected = []

    for (let i = 0; i < clipped.length; i++) {
        const start = clipped[i]
        const end = clipped[(i + 1) % clipped.length]

        for (let j = 0; j < samplesPerEdge; j++) {
            const t = j / samplesPerEdge

            const direction = {
                x: start.x + (end.x - start.x) * t,
                y: start.y + (end.y - start.y) * t,
                z: start.z + (end.z - start.z) * t
            }

            const magnitude = Math.hypot(
                direction.x,
                direction.y,
                direction.z
            )

            if (!Number.isFinite(magnitude) || magnitude === 0) {
                return null
            }

            const normalized = {
                x: direction.x / magnitude,
                y: direction.y / magnitude,
                z: direction.z / magnitude
            }

            const angles = getGeographicAngles(normalized)

            if (!angles) return null

            const point = projectSkyPoint({
                azimuth: angles.azimuth,
                elevation: Math.max(0, angles.elevation),
                centerX,
                centerY,
                radius
            })

            if (!point) return null

            projected.push(point)
        }
    }

    return projected
}
