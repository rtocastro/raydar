import {
    rotateVectorToGeographic,
    getGeographicAngles
} from './geographicDirection.js'

const forward = { x: 0, y: 1, z: 0 }
const diagonal = { x: 0, y: Math.SQRT1_2, z: Math.SQRT1_2 }
const overhead = { x: 0, y: 0, z: 1 }
const ground = { x: 0, y: 0, z: -1 }

const tests = [
    ['North', forward, 0, 0, 0],
    ['East', forward, 90, 90, 0],
    ['South', forward, 180, 180, 0],
    ['West', forward, 270, 270, 0],
    ['Southeast', forward, 135, 135, 0],
    ['Southwest upward', diagonal, 225, 225, 45],
    ['Overhead', overhead, 90, null, 90],
    ['Ground', ground, 180, null, -90],
    ['Heading wraparound', forward, 450, 90, 0],
    ['Negative rotation', forward, -90, 270, 0]
]

let failures = 0

for (const [
    name,
    vector,
    offset,
    expectedAzimuth,
    expectedElevation
] of tests) {
    const rotated = rotateVectorToGeographic(
        vector,
        offset
    )

    const result = getGeographicAngles(rotated)

    const azimuthPassed = expectedAzimuth === null
        ? result.azimuth === null
        : result.azimuth !== null &&
          Math.abs(
              ((result.azimuth - expectedAzimuth + 540) % 360) - 180
          ) < 0.01

    const elevationPassed =
        Math.abs(result.elevation - expectedElevation) < 0.01

    const passed = azimuthPassed && elevationPassed

    if (!passed) failures++

    console.log(
        `${passed ? 'PASS' : 'FAIL'} | ${name}` +
        ` | Azimuth: ${result.azimuth?.toFixed(2) ?? 'N/A'}` +
        ` | Elevation: ${result.elevation.toFixed(2)}`
    )
}

console.log(`\n${tests.length - failures}/${tests.length} tests passed`)

if (failures > 0) process.exitCode = 1