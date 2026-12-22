export function getScreenOrientationAngle() {
    const angle =
        window.screen.orientation?.angle ??
        window.orientation

    return Number.isFinite(angle)
        ? ((angle % 360) + 360) % 360
        : null
}

export function getScreenRelativeHeading(
    trueHeading,
    screenAngle
) {
    if (
        !Number.isFinite(trueHeading) ||
        !Number.isFinite(screenAngle)
    ) {
        return null
    }

    return (
        ((trueHeading + screenAngle) % 360) + 360
    ) % 360
}