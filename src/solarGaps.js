
const COMPASS_SECTORS = [
    'N', 'NE', 'E', 'SE',
    'S', 'SW', 'W', 'NW'
]

export function getSolarRegion({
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

    const normalizedAzimuth =
        ((azimuth % 360) + 360) % 360

    const sectorIndex =
        Math.floor((normalizedAzimuth + 22.5) / 45) % 8

    const direction = COMPASS_SECTORS[sectorIndex]

    const elevationBand =
        elevation < 30
            ? 'low'
            : elevation < 60
                ? 'mid'
                : 'high'

    return {
        id: `${direction}-${elevationBand}`,
        direction,
        elevationBand,
        centerAzimuth: sectorIndex * 45,
        centerElevation:
            elevationBand === 'low'
                ? 15
                : elevationBand === 'mid'
                    ? 45
                    : 75
    }
}

export function identifySolarGaps(seasonalCoverage) {
    if (
        !seasonalCoverage ||
        !Array.isArray(seasonalCoverage.seasons)
    ) {
        return null
    }

    const regions = new Map()

    let totalUncoveredPoints = 0

    for (const season of seasonalCoverage.seasons) {
        if (!Array.isArray(season?.points)) continue

        for (const point of season.points) {
            if (point?.covered !== false) continue

            const region = getSolarRegion(point)

            if (!region) continue

            totalUncoveredPoints++

            if (!regions.has(region.id)) {
                regions.set(region.id, {
                    ...region,
                    uncoveredPoints: 0,
                    seasonalCounts: {},
                    points: []
                })
            }

            const entry = regions.get(region.id)

            entry.uncoveredPoints++

            entry.seasonalCounts[season.id] =
                (entry.seasonalCounts[season.id] || 0) + 1

            entry.points.push({
                ...point,
                seasonId: season.id
            })
        }
    }

    const rankedRegions = Array.from(regions.values())
        .map(region => ({
            ...region,
            gapPercentage:
                region.uncoveredPoints /
                totalUncoveredPoints * 100
        }))
        .sort(
            (a, b) =>
                b.uncoveredPoints - a.uncoveredPoints
        )

    return {
        totalUncoveredPoints,
        regionCount: rankedRegions.length,
        regions: rankedRegions,
        largestGap: rankedRegions[0] ?? null,
        method: 'compass-elevation-regions',
        verified: false
    }
}
