import {
    prepareScan,
    isDirectionCovered
} from './skyCoverage.js'

import { getCameraProfile } from './cameraProfiles.js'

const DEG_TO_RAD = Math.PI / 180

export function createCameraBasis({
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

    const sinA = Math.sin(a)
    const cosA = Math.cos(a)
    const sinE = Math.sin(e)
    const cosE = Math.cos(e)

    return {
        forward: {
            x: cosE * sinA,
            y: cosE * cosA,
            z: sinE
        },

        up: {
            x: -sinE * sinA,
            y: -sinE * cosA,
            z: cosE
        },

        right: {
            x: cosA,
            y: -sinA,
            z: 0
        }
    }
}

export function generateCameraCandidates({
    azimuthStep = 10,
    elevationStep = 10
} = {}) {
    if (
        !Number.isInteger(azimuthStep) ||
        !Number.isInteger(elevationStep) ||
        azimuthStep < 1 ||
        azimuthStep > 360 ||
        elevationStep < 1 ||
        elevationStep > 90
    ) {
        return null
    }

    const candidates = []
    const elevations = []

    for (
        let elevation = 0;
        elevation < 90;
        elevation += elevationStep
    ) {
        elevations.push(elevation)
    }

    elevations.push(90)

    for (
        let azimuth = 0;
        azimuth < 360;
        azimuth += azimuthStep
    ) {
        for (const elevation of elevations) {
            const basis = createCameraBasis({
                azimuth,
                elevation
            })

            for (const orientation of [
                'portrait',
                'landscape'
            ]) {
                candidates.push({
                    id: `${azimuth}-${elevation}-${orientation}`,
                    azimuth,
                    elevation,
                    orientation,
                    basis,
                    roll: elevation === 90 ? null : 0,
                    verified: false
                })
            }
        }
    }

    return candidates
}


export function scoreCameraCandidate({
    candidate,
    solarGaps,
    horizontalFov,
    verticalFov
} = {}) {
    if (
        !candidate?.basis ||
        !Array.isArray(solarGaps?.regions)
    ) {
        return null
    }

    const simulatedScan = prepareScan({
        imageOrientation: {
            geographicBasis: candidate.basis
        },
        cameraIntrinsics: {
            horizontalFov,
            verticalFov
        }
    })

    if (!simulatedScan) return null

    let additionalPoints = 0
    let totalMissingPoints = 0

    const seasonalGains = {}
    const regionalGains = {}

    for (const region of solarGaps.regions) {
        if (!Array.isArray(region?.points)) continue

        for (const point of region.points) {
            if (
                point?.covered !== false ||
                !Number.isFinite(point.azimuth) ||
                !Number.isFinite(point.elevation) ||
                point.elevation < 0 ||
                point.elevation > 90
            ) {
                continue
            }

            totalMissingPoints++

            const a = point.azimuth * DEG_TO_RAD
            const e = point.elevation * DEG_TO_RAD

            const direction = {
                x: Math.cos(e) * Math.sin(a),
                y: Math.cos(e) * Math.cos(a),
                z: Math.sin(e)
            }

            if (
                !isDirectionCovered(
                    direction,
                    simulatedScan
                )
            ) {
                continue
            }

            additionalPoints++

            const seasonId =
                point.seasonId ?? 'unknown'

            seasonalGains[seasonId] =
                (seasonalGains[seasonId] || 0) + 1

            regionalGains[region.id] =
                (regionalGains[region.id] || 0) + 1
        }
    }

    return {
        ...candidate,
        horizontalFov,
        verticalFov,
        additionalPoints,
        totalMissingPoints,
        remainingMissingPoints:
            totalMissingPoints - additionalPoints,
        missingCoverageGain:
            totalMissingPoints > 0
                ? additionalPoints /
                    totalMissingPoints * 100
                : 0,
        seasonalGains,
        regionalGains,
        verified: false
    }
}


export function recommendScans({
    solarGaps,
    camera = 'environment',
    zoom = 1,
    azimuthStep = 10,
    elevationStep = 10,
    maxRecommendations = 5,
    useExperimentalProfile = false
} = {}) {
    if (
        !Array.isArray(solarGaps?.regions) ||
        !Number.isInteger(maxRecommendations) ||
        maxRecommendations < 1
    ) {
        return null
    }

    const candidates = generateCameraCandidates({
        azimuthStep,
        elevationStep
    })

    if (!candidates) return null

    const profiles = {
        portrait: getCameraProfile({
            camera,
            width: 720,
            height: 1280,
            zoom,
            useExperimentalProfile
        }),

        landscape: getCameraProfile({
            camera,
            width: 1280,
            height: 720,
            zoom,
            useExperimentalProfile
        })
    }

    if (!profiles.portrait || !profiles.landscape) {
        return null
    }

    const scoredCandidates = []

    for (const candidate of candidates) {
        const profile = profiles[candidate.orientation]

        const result = scoreCameraCandidate({
            candidate,
            solarGaps,
            horizontalFov: profile.horizontalFov,
            verticalFov: profile.verticalFov
        })

        if (result) {
            scoredCandidates.push({
                ...result,
                camera,
                zoom,
                profileName: profile.name,
                profileStatus: profile.status
            })
        }
    }

    const rankedCandidates = scoredCandidates
        .filter(candidate => candidate.additionalPoints > 0)
        .sort((a, b) =>
            b.additionalPoints - a.additionalPoints ||
            a.elevation - b.elevation ||
            a.azimuth - b.azimuth ||
            a.orientation.localeCompare(b.orientation)
        )

    const recommendations = rankedCandidates
        .slice(0, maxRecommendations)
        .map((candidate, index) => ({
            ...candidate,
            rank: index + 1
        }))

    return {
        evaluatedCandidates: scoredCandidates.length,
        usefulCandidates: rankedCandidates.length,
        totalMissingPoints:
            scoredCandidates[0]?.totalMissingPoints ?? 0,
        recommendations,
        bestRecommendation: recommendations[0] ?? null,
        method: 'grid-search-solar-coverage',
        verified: false
    }
}

