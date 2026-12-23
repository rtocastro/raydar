import { getCameraElevation } from './cameraGeometry.js'

const tests = [
    { name: 'Rear camera - horizon', beta: 90, gamma: 0, camera: 'environment', expected: 0 },
    { name: 'Rear camera - upward 45°', beta: 135, gamma: 0, camera: 'environment', expected: 45 },
    { name: 'Rear camera - overhead', beta: 180, gamma: 0, camera: 'environment', expected: 90 },
    { name: 'Rear camera - downward', beta: 0, gamma: 0, camera: 'environment', expected: -90 },
    { name: 'Front camera - overhead', beta: 0, gamma: 0, camera: 'user', expected: 90 },
    { name: 'Landscape - horizon', beta: 0, gamma: 90, camera: 'environment', expected: 0 }
]

tests.forEach(test => {
    const result = getCameraElevation(
        test.beta,
        test.gamma,
        test.camera
    )

    const passed = Math.abs(result - test.expected) < 0.01

    console.log(
        `${passed ? 'PASS' : 'FAIL'} | ${test.name} | Expected: ${test.expected}° | Actual: ${result.toFixed(2)}°`
    )
})