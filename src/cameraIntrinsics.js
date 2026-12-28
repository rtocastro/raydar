
const DEG_TO_RAD = Math.PI / 180
const RAD_TO_DEG = 180 / Math.PI

function isPositiveNumber(value) {
    return Number.isFinite(value) && value > 0
}

function isValidFov(value) {
    return Number.isFinite(value) &&
        value > 0 &&
        value < 180
}

// Calculate field of view from a physical measurement.
export function calculateMeasuredFov(
    visibleSize,
    distance
) {
    if (
        !isPositiveNumber(visibleSize) ||
        !isPositiveNumber(distance)
    ) {
        return null
    }

    return 2 * Math.atan(
        visibleSize / (2 * distance)
    ) * RAD_TO_DEG
}

// Calculate vertical FOV from horizontal FOV.
export function horizontalToVerticalFov(
    horizontalFov,
    aspectRatio
) {
    if (
        !isValidFov(horizontalFov) ||
        !isPositiveNumber(aspectRatio)
    ) {
        return null
    }

    return 2 * Math.atan(
        Math.tan(horizontalFov * DEG_TO_RAD / 2) /
        aspectRatio
    ) * RAD_TO_DEG
}

// Calculate horizontal FOV from vertical FOV.
export function verticalToHorizontalFov(
    verticalFov,
    aspectRatio
) {
    if (
        !isValidFov(verticalFov) ||
        !isPositiveNumber(aspectRatio)
    ) {
        return null
    }

    return 2 * Math.atan(
        Math.tan(verticalFov * DEG_TO_RAD / 2) *
        aspectRatio
    ) * RAD_TO_DEG
}

// Calculate diagonal field of view.
export function calculateDiagonalFov(
    horizontalFov,
    verticalFov
) {
    if (
        !isValidFov(horizontalFov) ||
        !isValidFov(verticalFov)
    ) {
        return null
    }

    const horizontal = Math.tan(
        horizontalFov * DEG_TO_RAD / 2
    )

    const vertical = Math.tan(
        verticalFov * DEG_TO_RAD / 2
    )

    return 2 * Math.atan(
        Math.hypot(horizontal, vertical)
    ) * RAD_TO_DEG
}
