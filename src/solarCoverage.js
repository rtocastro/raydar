
import {
    prepareScan,
    isDirectionCovered
} from './skyCoverage.js'

const DEG_TO_RAD = Math.PI / 180

export function solarPositionToVector({
    azimuth,
    elevation
} = {}) {
    if (
        !Number.isFinite(azimuth) ||
        !Number.isFinite(elevation) ||
        elevation < 0 ||
        elevation > 90
    ) {
        return null
    }

    const a = azimuth * DEG_TO_RAD
    const e = elevation * DEG_TO_RAD

    return {
        x: Math.cos(e) * Math.sin(a),
        y: Math.cos(e) * Math.cos(a),
        z: Math.sin(e)
    }
}

export function calculateSolarPathCoverage(
    points = [],
    scans = []
) {
    if (
        !Array.isArray(points) ||
        !Array.isArray(scans)
    ) {
        return null
    }

    const preparedScans = scans
        .map(prepareScan)
        .filter(Boolean)

    const evaluatedPoints = []

    for (const point of points) {
        if (!point) continue

        const direction = solarPositionToVector(point)

        if (!direction) continue

        const covered = preparedScans.some(scan =>
            isDirectionCovered(direction, scan)
        )

        evaluatedPoints.push({
            ...point,
            direction,
            covered
        })
    }

    const totalPoints = evaluatedPoints.length

    const coveredPoints = evaluatedPoints.filter(
        point => point.covered
    ).length

    const uncoveredPoints = totalPoints - coveredPoints

    const coveragePercentage = totalPoints > 0
        ? coveredPoints / totalPoints * 100
        : null

    return {
        totalPoints,
        coveredPoints,
        uncoveredPoints,
        coveragePercentage,
        remainingPercentage: coveragePercentage === null
            ? null
            : 100 - coveragePercentage,
        totalScans: scans.length,
        compatibleScans: preparedScans.length,
        points: evaluatedPoints,
        method: 'sampled-solar-path',
        verified: false
    }
}


export function calculateSeasonalSolarCoverage(
    paths = [],
    scans = []
) {
    if (
        !Array.isArray(paths) ||
        !Array.isArray(scans)
    ) {
        return null
    }

    const seasons = []

    for (const path of paths) {
        if (!path || !Array.isArray(path.points)) {
            continue
        }

        const coverage = calculateSolarPathCoverage(
            path.points,
            scans
        )

        if (!coverage) continue

        seasons.push({
            ...path,
            ...coverage
        })
    }

    const totalPoints = seasons.reduce(
        (sum, season) => sum + season.totalPoints,
        0
    )

    const coveredPoints = seasons.reduce(
        (sum, season) => sum + season.coveredPoints,
        0
    )

    const uncoveredPoints = totalPoints - coveredPoints

    const coveragePercentage = totalPoints > 0
        ? coveredPoints / totalPoints * 100
        : null

    return {
        seasons,
        totalPoints,
        coveredPoints,
        uncoveredPoints,
        coveragePercentage,
        remainingPercentage: coveragePercentage === null
            ? null
            : 100 - coveragePercentage,
        method: 'sampled-seasonal-solar-paths',
        verified: false
    }
}
