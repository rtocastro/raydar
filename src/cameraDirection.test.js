import { getCameraDirectionVector } from './cameraGeometry.js'

const tests = [
    {
        name: 'Rear camera - forward',
        input: [0, 90, 0, 'environment'],
        expected: [0, 1, 0]
    },
    {
        name: 'Rear camera - right',
        input: [270, 90, 0, 'environment'],
        expected: [1, 0, 0]
    },
    {
        name: 'Rear camera - backward',
        input: [180, 90, 0, 'environment'],
        expected: [0, -1, 0]
    },
    {
        name: 'Rear camera - left',
        input: [90, 90, 0, 'environment'],
        expected: [-1, 0, 0]
    },
    {
        name: 'Rear camera - overhead',
        input: [0, 180, 0, 'environment'],
        expected: [0, 0, 1]
    },
    {
        name: 'Rear camera - ground',
        input: [0, 0, 0, 'environment'],
        expected: [0, 0, -1]
    },
    {
        name: 'Front camera - overhead',
        input: [0, 0, 0, 'user'],
        expected: [0, 0, 1]
    },
    {
        name: 'Rear camera - upward 45 degrees',
        input: [0, 135, 0, 'environment'],
        expected: [0, Math.SQRT1_2, Math.SQRT1_2]
    },
    {
        name: 'Rear camera - landscape',
        input: [0, 0, 90, 'environment'],
        expected: [-1, 0, 0]
    }
]

tests.forEach(test => {
    const result = getCameraDirectionVector(...test.input)
    const actual = [result.x, result.y, result.z]

    const magnitude = Math.hypot(...actual)

    const passed =
        actual.every((value, index) =>
            Math.abs(value - test.expected[index]) < 0.0001
        ) &&
        Math.abs(magnitude - 1) < 0.0001

    console.log(
        `${passed ? 'PASS' : 'FAIL'} | ${test.name} | ` +
        `X: ${result.x.toFixed(3)} | ` +
        `Y: ${result.y.toFixed(3)} | ` +
        `Z: ${result.z.toFixed(3)}`
    )
})