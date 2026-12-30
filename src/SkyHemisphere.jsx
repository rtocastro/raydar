
import { projectSkyPoint } from './skyProjection'

const CENTER = 170
const RADIUS = 130

const CARDINAL_DIRECTIONS = [
    { label: 'N', azimuth: 0 },
    { label: 'E', azimuth: 90 },
    { label: 'S', azimuth: 180 },
    { label: 'W', azimuth: 270 }
]

export default function SkyHemisphere() {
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

            <p>
                Estimated sky coverage will appear here
                as photographs are mapped.
            </p>

            <small>
                Experimental sky map · Unverified
            </small>
        </section>
    )
}
