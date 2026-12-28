
const EXPERIMENTAL_PROFILES = {
  environment: {
    name: 'Experimental rear camera',
    longAxisFov: 66.6,
    referenceAspectRatio: 16 / 9,
    zoom: 1,
    status: 'experimental',
  },

  user: {
    name: 'Experimental front camera',
    longAxisFov: 68.4,
    referenceAspectRatio: 16 / 9,
    zoom: 1,
    status: 'experimental',
  },
}

const toRadians = (degrees) => degrees * Math.PI / 180
const toDegrees = (radians) => radians * 180 / Math.PI

export function getCameraProfile({
  camera,
  width,
  height,
  zoom,
  useExperimentalProfile = false,
} = {}) {
  if (!useExperimentalProfile) return null

  const profile = EXPERIMENTAL_PROFILES[camera]

  if (!profile) return null

  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return null
  }

  if (zoom !== profile.zoom) return null

  const aspectRatio = width / height
  const normalizedAspectRatio =
    Math.max(width, height) / Math.min(width, height)

  if (
    Math.abs(
      normalizedAspectRatio - profile.referenceAspectRatio
    ) > 0.02
  ) {
    return null
  }

  const longAxisFov = profile.longAxisFov

  const shortAxisFov = toDegrees(
    2 * Math.atan(
      Math.tan(toRadians(longAxisFov) / 2) /
      normalizedAspectRatio
    )
  )

  const isLandscape = width >= height

  const horizontalFov = isLandscape
    ? longAxisFov
    : shortAxisFov

  const verticalFov = isLandscape
    ? shortAxisFov
    : longAxisFov

  const diagonalFov = toDegrees(
    2 * Math.atan(
      Math.hypot(
        Math.tan(toRadians(horizontalFov) / 2),
        Math.tan(toRadians(verticalFov) / 2)
      )
    )
  )

  return {
    name: profile.name,
    camera,
    width,
    height,
    zoom,
    aspectRatio,
    horizontalFov,
    verticalFov,
    diagonalFov,
    status: profile.status,
    calibrated: false,
  }
}
