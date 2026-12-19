
import assert from 'node:assert/strict'

import {
    getMagneticDeclination,
    normalizeHeading,
    magneticToTrueHeading,
    MAGNETIC_MODEL
} from './src/magneticEngine.js'

const locations = [
    {
        name: 'Los Angeles',
        latitude: 34.0522,
        longitude: -118.2437
    },
    {
        name: 'San Francisco',
        latitude: 37.7749,
        longitude: -122.4194
    },
    {
        name: 'New York',
        latitude: 40.7128,
        longitude: -74.0060
    },
    {
        name: 'Miami',
        latitude: 25.7617,
        longitude: -80.1918
    }
]

const date = new Date('2026-12-19T12:00:00Z')

console.log('Magnetic model:', MAGNETIC_MODEL)
console.log('Test date:', date.toISOString())

const results = locations.map(location => {
    const declination = getMagneticDeclination(
        location,
        date
    )

    assert.ok(Number.isFinite(declination))

    return {
        city: location.name,
        declination,
        magneticHeading: 90,
        trueHeading: magneticToTrueHeading(
            90,
            declination
        )
    }
})

console.table(results)

// Heading normalization
assert.equal(normalizeHeading(360), 0)
assert.equal(normalizeHeading(-10), 350)
assert.equal(normalizeHeading(370), 10)

// East and west declination
assert.equal(magneticToTrueHeading(90, 12), 102)
assert.equal(magneticToTrueHeading(90, -12), 78)

// Crossing north
assert.equal(magneticToTrueHeading(355, 12), 7)
assert.equal(magneticToTrueHeading(5, -12), 353)

// Missing or invalid information
assert.equal(getMagneticDeclination(null), null)
assert.equal(magneticToTrueHeading(null, 12), null)
assert.equal(magneticToTrueHeading(90, null), null)
assert.equal(normalizeHeading(NaN), null)

// Expired magnetic model
assert.equal(
    getMagneticDeclination(
        locations[0],
        new Date('2030-01-01T00:00:00Z')
    ),
    null
)

console.log('All magnetic engine tests passed!')
