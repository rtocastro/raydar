
import test from 'node:test'
import assert from 'node:assert/strict'
import { getCameraProfile } from './cameraProfiles.js'

const rear = {
  camera: 'environment',
  width: 1280,
  height: 720,
  zoom: 1,
  useExperimentalProfile: true,
}

const front = {
  ...rear,
  camera: 'user',
}

const approximatelyEqual = (a, b, tolerance = 0.001) => {
  assert.ok(Math.abs(a - b) < tolerance)
}

test('Rear camera landscape profile', () => {
  const profile = getCameraProfile(rear)

  approximatelyEqual(profile.horizontalFov, 66.6)
  assert.ok(profile.verticalFov < profile.horizontalFov)
})

test('Rear camera portrait profile', () => {
  const profile = getCameraProfile({
    ...rear,
    width: 720,
    height: 1280,
  })

  approximatelyEqual(profile.verticalFov, 66.6)
  assert.ok(profile.horizontalFov < profile.verticalFov)
})

test('Front camera landscape profile', () => {
  const profile = getCameraProfile(front)

  approximatelyEqual(profile.horizontalFov, 68.4)
})

test('Front camera portrait profile', () => {
  const profile = getCameraProfile({
    ...front,
    width: 720,
    height: 1280,
  })

  approximatelyEqual(profile.verticalFov, 68.4)
})

test('Rotation swaps horizontal and vertical FOV', () => {
  const landscape = getCameraProfile(rear)

  const portrait = getCameraProfile({
    ...rear,
    width: 720,
    height: 1280,
  })

  approximatelyEqual(
    landscape.horizontalFov,
    portrait.verticalFov
  )

  approximatelyEqual(
    landscape.verticalFov,
    portrait.horizontalFov
  )
})

test('Diagonal FOV remains unchanged after rotation', () => {
  const landscape = getCameraProfile(rear)

  const portrait = getCameraProfile({
    ...rear,
    width: 720,
    height: 1280,
  })

  approximatelyEqual(
    landscape.diagonalFov,
    portrait.diagonalFov
  )
})

test('FOV matches image aspect ratio', () => {
  const profile = getCameraProfile(rear)

  const horizontal = Math.tan(
    profile.horizontalFov * Math.PI / 360
  )

  const vertical = Math.tan(
    profile.verticalFov * Math.PI / 360
  )

  approximatelyEqual(horizontal / vertical, 16 / 9)
})

test('Experimental profiles are not calibrated', () => {
  const profile = getCameraProfile(rear)

  assert.equal(profile.calibrated, false)
  assert.equal(profile.status, 'experimental')
})

test('Experimental profiles require opt-in', () => {
  assert.equal(
    getCameraProfile({
      ...rear,
      useExperimentalProfile: false,
    }),
    null
  )
})

test('Reject unknown camera', () => {
  assert.equal(
    getCameraProfile({ ...rear, camera: 'unknown' }),
    null
  )
})

test('Reject unsupported zoom', () => {
  assert.equal(
    getCameraProfile({ ...rear, zoom: 2 }),
    null
  )
})

test('Reject missing zoom', () => {
  assert.equal(
    getCameraProfile({ ...rear, zoom: undefined }),
    null
  )
})

test('Reject unsupported aspect ratio', () => {
  assert.equal(
    getCameraProfile({
      ...rear,
      width: 1024,
      height: 768,
    }),
    null
  )
})

test('Reject invalid image dimensions', () => {
  for (const width of [0, -1, NaN, Infinity]) {
    assert.equal(
      getCameraProfile({ ...rear, width }),
      null
    )
  }
})

test('Support equivalent 16:9 resolutions', () => {
  const original = getCameraProfile(rear)

  const larger = getCameraProfile({
    ...rear,
    width: 1920,
    height: 1080,
  })

  approximatelyEqual(
    original.horizontalFov,
    larger.horizontalFov
  )

  approximatelyEqual(
    original.verticalFov,
    larger.verticalFov
  )
})

test('Reject missing configuration', () => {
  assert.equal(getCameraProfile(), null)
})
