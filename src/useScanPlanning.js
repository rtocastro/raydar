
import { useMemo } from 'react'
import { calculateSkyCoverage } from './skyCoverage'
import { getSeasonalSolarPaths } from './solarPath'
import { calculateSeasonalSolarCoverage } from './solarCoverage'
import { identifySolarGaps } from './solarGaps'
import { recommendScans } from './scanRecommendations.js'

const EMPTY_SCANS = []

export default function useScanPlanning({
    scans = EMPTY_SCANS,
    latitude = null,
    longitude = null
} = {}) {
    const coverage = useMemo(
        () => calculateSkyCoverage(scans),
        [scans]
    )

    const solarPaths = useMemo(() => {
        if (
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude)
        ) {
            return []
        }

        return getSeasonalSolarPaths({
            latitude,
            longitude
        }) ?? []
    }, [latitude, longitude])

    const solarCoverage = useMemo(
        () => calculateSeasonalSolarCoverage(
            solarPaths,
            scans
        ),
        [solarPaths, scans]
    )

    const solarGaps = useMemo(
        () => identifySolarGaps(solarCoverage),
        [solarCoverage]
    )

    const scanRecommendations = useMemo(
        () => recommendScans({
            solarGaps,
            camera: 'environment',
            zoom: 1,
            azimuthStep: 10,
            elevationStep: 10,
            maxRecommendations: 5,
            useExperimentalProfile:
                import.meta.env.VITE_EXPERIMENTAL_CAMERA_PROFILES === 'true'
        }),
        [solarGaps]
    )

    const bestRecommendation =
        scanRecommendations?.bestRecommendation ?? null

    return useMemo(() => ({
        coverage,
        solarPaths,
        solarCoverage,
        solarGaps,
        scanRecommendations,
        bestRecommendation
    }), [
        coverage,
        solarPaths,
        solarCoverage,
        solarGaps,
        scanRecommendations,
        bestRecommendation
    ])
}
