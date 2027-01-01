
const DEG_TO_RAD = Math.PI / 180
const RAD_TO_DEG = 180 / Math.PI

export function normalizeDegrees(degrees) {
    if (!Number.isFinite(degrees)) return null

    return ((degrees % 360) + 360) % 360
}

export function shortestAngularDifference(
    current,
    target
) {
    if (
        !Number.isFinite(current) ||
        !Number.isFinite(target)
    ) {
        return null
    }

    return normalizeDegrees(
        target - current + 180
    ) - 180
}

export function calculateAngularSeparation({
    currentAzimuth,
    currentElevation,
    targetAzimuth,
    targetElevation
} = {}) {
    if (
        ![
            currentAzimuth,
            currentElevation,
            targetAzimuth,
            targetElevation
        ].every(Number.isFinite) ||
        Math.abs(currentElevation) > 90 ||
        Math.abs(targetElevation) > 90
    ) {
        return null
    }

    const currentA = currentAzimuth * DEG_TO_RAD
    const currentE = currentElevation * DEG_TO_RAD

    const targetA = targetAzimuth * DEG_TO_RAD
    const targetE = targetElevation * DEG_TO_RAD

    const dot =
        Math.sin(currentE) * Math.sin(targetE) +
        Math.cos(currentE) *
        Math.cos(targetE) *
        Math.cos(targetA - currentA)

    const clampedDot = Math.max(
        -1,
        Math.min(1, dot)
    )

    return Math.acos(clampedDot) * RAD_TO_DEG
}

export function calculatePoseDifference({
    currentPose,
    targetPose
} = {}) {
    if (!currentPose || !targetPose) return null

    const angularSeparation =
        calculateAngularSeparation({
            currentAzimuth: currentPose.azimuth,
            currentElevation: currentPose.elevation,
            targetAzimuth: targetPose.azimuth,
            targetElevation: targetPose.elevation
        })

    if (angularSeparation === null) return null

    const azimuthReliable =
        Math.abs(currentPose.elevation) < 85 &&
        Math.abs(targetPose.elevation) < 85

    const azimuthDifference = azimuthReliable
        ? shortestAngularDifference(
            currentPose.azimuth,
            targetPose.azimuth
        )
        : null

    const elevationDifference =
        targetPose.elevation - currentPose.elevation

    const rollDifference = azimuthReliable
        ? shortestAngularDifference(
            currentPose.roll,
            targetPose.roll
        )
        : null

    const validOrientations = [
        'portrait',
        'landscape'
    ]

    const orientationMatches =
        validOrientations.includes(
            currentPose.orientation
        ) &&
        validOrientations.includes(
            targetPose.orientation
        )
            ? currentPose.orientation ===
                targetPose.orientation
            : null

    return {
        azimuthDifference,
        elevationDifference,
        rollDifference,
        angularSeparation,
        orientationMatches,
        azimuthReliable,
        verified: false
    }
}


export function generateMovementInstructions({
    poseDifference,
    targetOrientation,
    azimuthTolerance = 3,
    elevationTolerance = 3,
    rollTolerance = 3
} = {}) {
    if (
        !poseDifference ||
        ![
            azimuthTolerance,
            elevationTolerance,
            rollTolerance
        ].every(value =>
            Number.isFinite(value) && value >= 0
        )
    ) {
        return null
    }

    const instructions = []

    function addAngularInstruction({
        axis,
        difference,
        tolerance,
        positiveDirection,
        negativeDirection,
        positiveMessage,
        negativeMessage,
        alignedMessage,
        unavailableMessage
    }) {
        if (!Number.isFinite(difference)) {
            instructions.push({
                axis,
                status: 'unavailable',
                direction: null,
                degrees: null,
                message: unavailableMessage
            })

            return
        }

        const degrees = Math.abs(difference)

        if (degrees <= tolerance) {
            instructions.push({
                axis,
                status: 'aligned',
                direction: null,
                degrees,
                message: alignedMessage
            })

            return
        }

        const positive = difference > 0

        instructions.push({
            axis,
            status: 'adjust',
            direction: positive
                ? positiveDirection
                : negativeDirection,
            degrees,
            message: `${
                positive
                    ? positiveMessage
                    : negativeMessage
            } ${Math.round(degrees)}°`
        })
    }

    if (poseDifference.orientationMatches === false) {
        instructions.push({
            axis: 'orientation',
            status: 'adjust',
            direction: targetOrientation,
            degrees: null,
            message:
                `Switch to ${targetOrientation}`
        })
    } else {
        instructions.push({
            axis: 'orientation',
            status:
                poseDifference.orientationMatches === true
                    ? 'aligned'
                    : 'unavailable',
            direction: null,
            degrees: null,
            message:
                poseDifference.orientationMatches === true
                    ? 'Phone orientation aligned'
                    : 'Phone orientation unavailable'
        })
    }

    addAngularInstruction({
        axis: 'azimuth',
        difference: poseDifference.azimuthDifference,
        tolerance: azimuthTolerance,
        positiveDirection: 'right',
        negativeDirection: 'left',
        positiveMessage: 'Turn right',
        negativeMessage: 'Turn left',
        alignedMessage: 'Direction aligned',
        unavailableMessage:
            'Horizontal direction unavailable'
    })

    addAngularInstruction({
        axis: 'elevation',
        difference: poseDifference.elevationDifference,
        tolerance: elevationTolerance,
        positiveDirection: 'up',
        negativeDirection: 'down',
        positiveMessage: 'Tilt upward',
        negativeMessage: 'Tilt downward',
        alignedMessage: 'Elevation aligned',
        unavailableMessage:
            'Elevation unavailable'
    })

    addAngularInstruction({
        axis: 'roll',
        difference: poseDifference.orientationMatches === true
            ? poseDifference.rollDifference
            : null,
        tolerance: rollTolerance,
        positiveDirection: 'clockwise',
        negativeDirection: 'counterclockwise',
        positiveMessage: 'Rotate image clockwise',
        negativeMessage: 'Rotate image counterclockwise',
        alignedMessage: 'Image level',
        unavailableMessage:
            'Image leveling unavailable'
    })

    return instructions
}


export function evaluateScanAlignment({
    currentPose,
    targetPose,
    isStable = false,
    sensorReady = false,
    azimuthTolerance = 3,
    elevationTolerance = 3,
    rollTolerance = 3,
    angularTolerance = 3
} = {}) {
    const tolerances = [
        azimuthTolerance,
        elevationTolerance,
        rollTolerance,
        angularTolerance
    ]

    if (
        !tolerances.every(value =>
            Number.isFinite(value) && value >= 0
        )
    ) {
        return null
    }

    const poseDifference = calculatePoseDifference({
        currentPose,
        targetPose
    })

    if (!poseDifference) return null

    const instructions = generateMovementInstructions({
        poseDifference,
        targetOrientation: targetPose.orientation,
        azimuthTolerance,
        elevationTolerance,
        rollTolerance
    })

    if (!instructions) return null

    const criteria = {
        orientation:
            poseDifference.orientationMatches === true,

        azimuth:
            Number.isFinite(
                poseDifference.azimuthDifference
            ) &&
            Math.abs(
                poseDifference.azimuthDifference
            ) <= azimuthTolerance,

        elevation:
            Math.abs(
                poseDifference.elevationDifference
            ) <= elevationTolerance,

        roll:
            Number.isFinite(
                poseDifference.rollDifference
            ) &&
            Math.abs(
                poseDifference.rollDifference
            ) <= rollTolerance,

        angularSeparation:
            poseDifference.angularSeparation <=
                angularTolerance
    }

    const totalCriteria =
        Object.keys(criteria).length

    const alignedCriteria =
        Object.values(criteria).filter(Boolean).length

    const isAligned =
        alignedCriteria === totalCriteria

    const stable = isStable === true
    const sensorsAvailable = sensorReady === true

    const ready =
        isAligned &&
        stable &&
        sensorsAvailable

    let status
    let message

    if (!sensorsAvailable) {
        status = 'sensor-unavailable'
        message = 'Waiting for orientation sensors'
    } else if (!poseDifference.azimuthReliable) {
        status = 'overhead-alignment-unavailable'
        message = 'Overhead alignment requires additional guidance'
    } else if (!isAligned) {
        status = 'adjust'
        message = 'Adjust camera position'
    } else if (!stable) {
        status = 'stabilizing'
        message = 'Hold your phone steady'
    } else {
        status = 'ready'
        message = 'Ready to capture'
    }

    return {
        poseDifference,
        instructions,
        criteria,
        totalCriteria,
        alignedCriteria,
        alignmentPercentage:
            alignedCriteria / totalCriteria * 100,
        isAligned,
        isStable: stable,
        sensorReady: sensorsAvailable,
        ready,
        status,
        message,
        verified: false
    }
}
