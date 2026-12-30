import { getSkyFootprint } from './skyFootprint'
import { projectSkyPoint } from './skyProjection'
import { useMemo } from 'react'
import { calculateSkyCoverage } from './skyCoverage'

const CENTER = 170
const RADIUS = 130

const CARDINAL_DIRECTIONS = [
    { label: 'N', azimuth: 0 },
    { label: 'E', azimuth: 90 },
    { label: 'S', azimuth: 180 },
    { label: 'W', azimuth: 270 }
]


export default function SkyHemisphere({ scans = [] }) {
    const coverage = useMemo(
        () => calculateSkyCoverage(scans),
        [scans]
    )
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
