
const DEG_TO_RAD = Math.PI / 180
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))

function dot(a, b) {
    return a.x * b.x + a.y * b.y + a.z * b.z
}

function isValidVector(vector) {
    return vector &&
        [vector.x, vector.y, vector.z]
            .every(Number.isFinite)
}

function isValidBasis(basis) {
    if (!basis) return false

    const { forward, up, right } = basis
    const vectors = [forward, up, right]

    if (!vectors.every(isValidVector)) {
        return false
    }

    const tolerance = 0.0001

    return vectors.every(vector =>
        Math.abs(dot(vector, vector) - 1) < tolerance
    ) &&
        Math.abs(dot(forward, up)) < tolerance &&
        Math.abs(dot(forward, right)) < tolerance &&
        Math.abs(dot(up, right)) < tolerance
}

export function generateSkySamples(sampleCount = 10000) {
    if (
        !Number.isInteger(sampleCount) ||
        sampleCount < 1 ||
        sampleCount > 100000
    ) {
        return null
    }

    return Array.from({ length: sampleCount }, (_, i) => {
        const z = (i + 0.5) / sampleCount
        const angle = i * GOLDEN_ANGLE
        const horizontal = Math.sqrt(1 - z * z)

        return {
            x: horizontal * Math.sin(angle),
            y: horizontal * Math.cos(angle),
            z
        }
    })
}

export function prepareScan(scan) {
    const basis = scan?.imageOrientation?.geographicBasis

    const horizontalFov =
        scan?.cameraIntrinsics?.horizontalFov

    const verticalFov =
        scan?.cameraIntrinsics?.verticalFov

    if (!isValidBasis(basis)) return null

    if (
        !Number.isFinite(horizontalFov) ||
        !Number.isFinite(verticalFov) ||
        horizontalFov <= 0 ||
        horizontalFov >= 180 ||
        verticalFov <= 0 ||
        verticalFov >= 180
    ) {
        return null
    }

    return {
        basis,
        horizontalLimit: Math.tan(
            horizontalFov * DEG_TO_RAD / 2
        ),
        verticalLimit: Math.tan(
            verticalFov * DEG_TO_RAD / 2
        )
    }
}

export function isDirectionCovered(direction, scan) {
    if (!isValidVector(direction) || !scan) {
        return false
    }

    const { basis, horizontalLimit, verticalLimit } = scan

    const depth = dot(direction, basis.forward)

    if (depth <= 0 || direction.z < 0) {
        return false
    }

    const horizontal =
        dot(direction, basis.right) / depth

    const vertical =
        dot(direction, basis.up) / depth

    return (
        Math.abs(horizontal) <= horizontalLimit &&
        Math.abs(vertical) <= verticalLimit
    )
}

export function calculateSkyCoverage(
    scans = [],
    sampleCount = 10000
) {
    if (!Array.isArray(scans)) return null

    const samples = generateSkySamples(sampleCount)

    if (!samples) return null

    const preparedScans = scans
        .map(prepareScan)
        .filter(Boolean)

    let coveredSamples = 0

    for (const direction of samples) {
        const covered = preparedScans.some(scan =>
            isDirectionCovered(direction, scan)
        )

        if (covered) {
            coveredSamples++
        }
    }

    const coveragePercentage =
        coveredSamples / sampleCount * 100

    return {
        totalScans: scans.length,
        compatibleScans: preparedScans.length,
        sampleCount,
        coveredSamples,
        uncoveredSamples: sampleCount - coveredSamples,
        coveragePercentage,
        remainingPercentage: 100 - coveragePercentage,
        method: 'fibonacci-hemisphere',
        verified: false
    }
}
