import { getSkyFootprint } from './skyFootprint'
import { projectSkyPoint } from './skyProjection'
import { useMemo } from 'react'
import { calculateSkyCoverage } from './skyCoverage'
import { getSeasonalSolarPaths } from './solarPath'
import { calculateSeasonalSolarCoverage } from './solarCoverage'
import { identifySolarGaps } from './solarGaps'
import { recommendScans } from './scanRecommendations.js'

const CENTER = 170
const RADIUS = 130

const CARDINAL_DIRECTIONS = [
    { label: 'N', azimuth: 0 },
    { label: 'E', azimuth: 90 },
    { label: 'S', azimuth: 180 },
    { label: 'W', azimuth: 270 }
]


export default function SkyHemisphere({
    scans = [],
    latitude = null,
    longitude = null
}) {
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

        const paths = getSeasonalSolarPaths({
            latitude,
            longitude
        })

        if (!paths) return []

        return paths.map(path => {
            const projectedPoints = path.points
                .map(point => projectSkyPoint({
                    azimuth: point.azimuth,
                    elevation: point.elevation,
                    centerX: CENTER,
                    centerY: CENTER,
                    radius: RADIUS
                }))
                .filter(Boolean)

            return {
                ...path,
                svgPoints: projectedPoints.map(point =>
                    `${point.x},${point.y}`
                ).join(' ')
            }
        })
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



    const footprints = scans.map(scan => {
        const points = getSkyFootprint({
            basis: scan.imageOrientation?.geographicBasis,
            horizontalFov: scan.cameraIntrinsics?.horizontalFov,
            verticalFov: scan.cameraIntrinsics?.verticalFov,
            centerX: CENTER,
            centerY: CENTER,
            radius: RADIUS
        })

        if (!points || points.length < 3) {
            return null
        }

        return {
            id: scan.id,
            points: points.map(point =>
                `${point.x},${point.y}`
            ).join(' ')
        }
    }).filter(Boolean)

    return (
        <section className="sky-hemisphere">
            <h3>Sky coverage</h3>

            <svg
                viewBox="0 0 340 340"
                width="100%"
                role="img"
                aria-label="Sky hemisphere showing cardinal directions and elevation rings"
            >
                {/* Sky background */}
                <circle
                    cx={CENTER}
                    cy={CENTER}
                    r={RADIUS}
                    fill="#eaf4f8"
                    stroke="#78909c"
                    strokeWidth="1.5"
                />


                {/* Saved photograph coverage */}
                {footprints.map(footprint => (
                    <polygon
                        key={footprint.id}
                        points={footprint.points}
                        fill="#16a34a"
                        fillOpacity="0.25"
                        stroke="#15803d"
                        strokeWidth="1.2"
                        strokeLinejoin="round"
                    />
                ))}


                {/* Elevation rings */}
                {[30, 60].map(elevation => {
                    const ringRadius =
                        RADIUS * (90 - elevation) / 90

                    return (
                        <g key={elevation}>
                            <circle
                                cx={CENTER}
                                cy={CENTER}
                                r={ringRadius}
                                fill="none"
                                stroke="#90a4ae"
                                strokeDasharray="4 4"
                            />

                            <text
                                x={CENTER + 7}
                                y={CENTER - ringRadius - 5}
                                fontSize="10"
                                fill="#546e7a"
                            >
                                {elevation}°
                            </text>
                        </g>
                    )
                })}

                {/* Compass grid */}
                {Array.from({ length: 8 }, (_, index) => {
                    const azimuth = index * 45

                    const point = projectSkyPoint({
                        azimuth,
                        elevation: 0,
                        centerX: CENTER,
                        centerY: CENTER,
                        radius: RADIUS
                    })

                    return (
                        <line
                            key={azimuth}
                            x1={CENTER}
                            y1={CENTER}
                            x2={point.x}
                            y2={point.y}
                            stroke="#90a4ae"
                            strokeOpacity="0.35"
                        />
                    )
                })}

                {/* Seasonal solar paths */}
                {solarPaths.map(path => (
                    <polyline
                        key={path.id}
                        points={path.svgPoints}
                        fill="none"
                        stroke={path.color}
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeDasharray={
                            path.id === 'september-equinox'
                                ? '5 4'
                                : undefined
                        }
                    />
                ))}


                {/* Cardinal directions */}
                {CARDINAL_DIRECTIONS.map(direction => {
                    const point = projectSkyPoint({
                        azimuth: direction.azimuth,
                        elevation: 0,
                        centerX: CENTER,
                        centerY: CENTER,
                        radius: RADIUS + 18
                    })

                    return (
                        <text
                            key={direction.label}
                            x={point.x}
                            y={point.y}
                            textAnchor="middle"
                            dominantBaseline="middle"
                            fontSize="14"
                            fontWeight="bold"
                            fill="currentColor"
                        >
                            {direction.label}
                        </text>
                    )
                })}

                {/* Zenith */}
                <circle
                    cx={CENTER}
                    cy={CENTER}
                    r="4"
                    fill="#546e7a"
                />

                <text
                    x={CENTER}
                    y={CENTER - 12}
                    textAnchor="middle"
                    fontSize="10"
                    fill="#546e7a"
                >
                    Zenith · 90°
                </text>
            </svg>


            {solarPaths.length > 0 && (
                <div className="solar-path-legend">
                    <h4>Seasonal solar paths</h4>

                    {solarPaths.map(path => (
                        <div
                            key={path.id}
                            className="solar-path-legend-item"
                        >
                            <span
                                className="solar-path-swatch"
                                style={{
                                    borderTop: `3px ${path.id === 'september-equinox'
                                        ? 'dashed'
                                        : 'solid'
                                        } ${path.color}`
                                }}
                            />

                            <span>{path.label}</span>
                        </div>
                    ))}

                    <small>
                        Astronomical sun paths on representative
                        seasonal dates. Obstructions are not included.
                    </small>
                </div>
            )}



            {coverage && (
                <div className="sky-coverage-progress">
                    <h4>Sky scan progress</h4>

                    <strong className="sky-coverage-percentage">
                        {coverage.coveragePercentage.toFixed(1)}%
                    </strong>

                    <p>Estimated photographed sky</p>

                    <progress
                        className="sky-coverage-bar"
                        value={coverage.coveragePercentage}
                        max={100}
                        aria-label="Estimated photographed sky coverage"
                    />

                    <p>
                        {coverage.remainingPercentage.toFixed(1)}%
                        remaining unscanned
                    </p>

                    <small>
                        Overlapping directions counted only once.
                    </small>
                </div>
            )}


            {solarCoverage &&
                solarCoverage.seasons.length > 0 && (
                    <div className="solar-coverage-progress">
                        <h4>Solar scan progress</h4>

                        <strong className="sky-coverage-percentage">
                            {solarCoverage.coveragePercentage !== null
                                ? `${solarCoverage.coveragePercentage.toFixed(1)}%`
                                : 'Unavailable'}
                        </strong>

                        <p>Estimated photographed solar positions</p>

                        {solarCoverage.coveragePercentage !== null && (
                            <>
                                <progress
                                    className="sky-coverage-bar"
                                    value={solarCoverage.coveragePercentage}
                                    max={100}
                                    aria-label="Estimated solar path coverage"
                                />

                                <p>
                                    {solarCoverage.remainingPercentage.toFixed(1)}%
                                    remaining unscanned
                                </p>
                            </>
                        )}

                        <div className="seasonal-coverage-list">
                            {solarCoverage.seasons.map(season => (
                                <div
                                    key={season.id}
                                    className="seasonal-coverage-item"
                                >
                                    <div className="seasonal-coverage-heading">
                                        <span>{season.label}</span>

                                        <strong>
                                            {season.coveragePercentage !== null
                                                ? `${season.coveragePercentage.toFixed(1)}%`
                                                : 'No daylight samples'}
                                        </strong>
                                    </div>

                                    {season.coveragePercentage !== null && (
                                        <div
                                            className="seasonal-coverage-track"
                                            role="progressbar"
                                            aria-label={`${season.label} coverage`}
                                            aria-valuenow={season.coveragePercentage}
                                            aria-valuemin={0}
                                            aria-valuemax={100}
                                        >
                                            <div
                                                className="seasonal-coverage-fill"
                                                style={{
                                                    width: `${season.coveragePercentage}%`,
                                                    backgroundColor: season.color
                                                }}
                                            />
                                        </div>
                                    )}

                                    <small>
                                        {season.coveredPoints} of {season.totalPoints}
                                        {' '}solar positions photographed
                                    </small>
                                </div>
                            ))}
                        </div>

                        <small>
                            Based on four representative seasonal dates.
                            Photographed directions do not indicate
                            confirmed direct sunlight.
                        </small>
                    </div>
                )}


{bestRecommendation && solarCoverage?.totalPoints > 0 && (
    <div className="scan-recommendation-panel">

        <h4>Recommended next scan</h4>

        <p>
            Capture the direction with the greatest
            estimated improvement in solar coverage.
        </p>

        <div className="scan-recommendation-grid">

            <div>
                <span>Direction</span>
                <strong>
                    {bestRecommendation.azimuth}°
                </strong>
            </div>

            <div>
                <span>Elevation</span>
                <strong>
                    {bestRecommendation.elevation}°
                </strong>
            </div>

            <div>
                <span>Orientation</span>
                <strong>
                    {bestRecommendation.orientation}
                </strong>
            </div>

        </div>

        <div className="scan-recommendation-gain">
            <span>Estimated additional solar positions</span>

            <strong>
                +{bestRecommendation.additionalPoints}
            </strong>
        </div>

        <div className="scan-recommendation-comparison">

            <div>
                <span>Current coverage</span>
                <strong>
                    {solarCoverage.coveragePercentage.toFixed(1)}%
                </strong>
            </div>

            <span>→</span>

            <div>
                <span>Projected coverage</span>
                <strong>
                    {(
                        (
                            solarCoverage.coveredPoints +
                            bestRecommendation.additionalPoints
                        ) /
                        solarCoverage.totalPoints * 100
                    ).toFixed(1)}%
                </strong>
            </div>

        </div>

        <div className="scan-recommendation-track">

            <div
                className="scan-recommendation-existing"
                style={{
                    width:
                        `${solarCoverage.coveragePercentage}%`
                }}
            />

            <div
                className="scan-recommendation-additional"
                style={{
                    width: `${
                        bestRecommendation.additionalPoints /
                        solarCoverage.totalPoints * 100
                    }%`
                }}
            />

        </div>

        <p>
            Estimated improvement: +
            {(
                bestRecommendation.additionalPoints /
                solarCoverage.totalPoints * 100
            ).toFixed(1)}
            {' '}percentage points
        </p>

        <p>
            {scanRecommendations.evaluatedCandidates}
            {' '}simulated photographs evaluated.
        </p>

        <small>
            Experimental estimate using the rear camera
            at 1× zoom. Coverage represents photographed
            solar positions, not confirmed direct sunlight.
        </small>

    </div>
)}



            {solarGaps && solarGaps.regionCount > 0 && (
                <div className="solar-gap-panel">
                    <h4>Missing solar directions</h4>

                    <p>
                        {solarGaps.totalUncoveredPoints} unphotographed
                        solar positions across {solarGaps.regionCount}
                        {' '}sky regions.
                    </p>

                    <div className="solar-gap-list">
                        {solarGaps.regions.map((region, index) => (
                            <div
                                key={region.id}
                                className="solar-gap-item"
                            >
                                <div className="solar-gap-heading">
                                    <strong>
                                        #{index + 1} {region.direction}
                                        {' · '}
                                        {region.elevationBand} elevation
                                    </strong>

                                    <span>
                                        {region.uncoveredPoints}
                                    </span>
                                </div>

                                <div className="seasonal-coverage-track">
                                    <div
                                        className="solar-gap-fill"
                                        style={{
                                            width: `${region.gapPercentage}%`
                                        }}
                                    />
                                </div>

                                <small>
                                    Azimuth: {region.centerAzimuth}°
                                    {' · '}
                                    Elevation: {region.centerElevation}°
                                </small>

                                <small>
                                    {region.gapPercentage.toFixed(1)}%
                                    of missing solar positions
                                </small>
                            </div>
                        ))}
                    </div>

                    <small>
                        Experimental gap analysis.
                        Region centers are not optimized
                        camera recommendations.
                    </small>
                </div>
            )}


            <p>
                {footprints.length} of {scans.length} saved scans
                contribute to the estimated sky coverage.
            </p>

            <p>
                Green areas represent photographed directions,
                not confirmed unobstructed sky.
            </p>


            <small>
                Experimental sky map · Unverified
            </small>
        </section>
    )
}
