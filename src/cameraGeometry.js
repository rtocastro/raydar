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


export function getCameraOrientationBasis(
    alpha,
    beta,
    gamma,
    camera = 'environment'
) {
    if (![alpha, beta, gamma].every(Number.isFinite)) {
        return null
    }

    if (!['environment', 'user'].includes(camera)) {
        return null
    }

    const a = alpha * DEG_TO_RAD
    const b = beta * DEG_TO_RAD
    const g = gamma * DEG_TO_RAD

    const ca = Math.cos(a)
    const sa = Math.sin(a)
    const cb = Math.cos(b)
    const sb = Math.sin(b)
    const cg = Math.cos(g)
    const sg = Math.sin(g)

    const forward = getCameraDirectionVector(
        alpha,
        beta,
        gamma,
        camera
    )

    const up = {
        x: -sa * cb,
        y: ca * cb,
        z: sb
    }

    const rightDirection =
        camera === 'user' ? -1 : 1

    const right = {
        x: rightDirection * (
            ca * cg - sa * sb * sg
        ),

        y: rightDirection * (
            sa * cg + ca * sb * sg
        ),

        z: rightDirection * (
            -cb * sg
        )
    }

    return {
        forward,
        up,
        right
    }
}
