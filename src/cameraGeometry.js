const DEG_TO_RAD = Math.PI / 180
const RAD_TO_DEG = 180 / Math.PI

export function getCameraElevation(
    beta,
    gamma,
    camera = 'environment'
) {
    if (
        !Number.isFinite(beta) ||
        !Number.isFinite(gamma)
    ) {
        return null
    }

    const betaRad = beta * DEG_TO_RAD
    const gammaRad = gamma * DEG_TO_RAD

    const verticalComponent =
        Math.cos(betaRad) * Math.cos(gammaRad)

    const direction =
        camera === 'user' ? 1 : -1

    const clamped = Math.max(
        -1,
        Math.min(1, verticalComponent * direction)
    )

    return Math.asin(clamped) * RAD_TO_DEG
}

export function normalizeDegrees(degrees) {
    return ((degrees % 360) + 360) % 360
}

export function getCameraDirectionVector(
    alpha,
    beta,
    gamma,
    camera = 'environment'
) {
    if (![alpha, beta, gamma].every(Number.isFinite)) {
        return null
    }

    const a = alpha * Math.PI / 180
    const b = beta * Math.PI / 180
    const g = gamma * Math.PI / 180

    const direction = camera === 'user' ? 1 : -1

    return {
        x: direction * (
            Math.cos(a) * Math.sin(g) +
            Math.sin(a) * Math.sin(b) * Math.cos(g)
        ),

        y: direction * (
            Math.sin(a) * Math.sin(g) -
            Math.cos(a) * Math.sin(b) * Math.cos(g)
        ),

        z: direction * (
            Math.cos(b) * Math.cos(g)
        )
    }
}