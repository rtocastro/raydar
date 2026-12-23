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