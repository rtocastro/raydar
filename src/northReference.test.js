import assert from 'node:assert/strict'
import { getNorthOffset } from './northReference.js'

const tests = [
    ['North aligned', 0, 0, 0],
    ['East reference', 0, 90, 90],
    ['East rotation', 270, 90, 0],
    ['West rotation', 90, 270, 0],
    ['Offset reference', 30, 60, 90],
    ['Heading wraparound', 350, 30, 20],
    ['Negative rotation', -90, 180, 90],
    ['Full rotation', 360, 0, 0],
    ['Missing alpha', null, 90, null],
    ['Missing heading', 90, null, null]
]

let passed = 0

for (const [name, alpha, heading, expected] of tests) {
    const actual = getNorthOffset(alpha, heading)

    assert.equal(actual, expected, name)

    console.log(
        `PASS | ${name} | Expected: ${expected} | Actual: ${actual}`
    )

    passed++
}

console.log(`\n${passed}/${tests.length} tests passed`)