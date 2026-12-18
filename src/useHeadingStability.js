
import { useEffect, useRef, useState } from 'react'

function angularDifference(a, b) {
  return Math.abs(((a - b + 540) % 360) - 180)
}

export default function useHeadingStability(
  orientation,
  isAligned,
  active,
  mode,
  camera
) {
  const samplesRef = useRef([])
  const [progress, setProgress] = useState(0)
  const [isStable, setIsStable] = useState(false)

  const REQUIRED_TIME = 2000
  const MAX_MOVEMENT = 3
  const MAX_ACCURACY = 10
  const MAX_SAMPLE_GAP = 500

  useEffect(() => {
    samplesRef.current = []
    setProgress(0)
    setIsStable(false)
  }, [mode, camera, active])

  useEffect(() => {
    const heading = orientation?.compassHeading
    const accuracy = orientation?.compassAccuracy

    const valid =
      active &&
      isAligned &&
      Number.isFinite(heading) &&
      Number.isFinite(accuracy) &&
      accuracy >= 0 &&
      accuracy <= MAX_ACCURACY

    if (!valid) {
      samplesRef.current = []
      setProgress(0)
      setIsStable(false)
      return
    }

    const now = performance.now()
    let samples = samplesRef.current
    const last = samples[samples.length - 1]

    if (
      last &&
      now - last.time > MAX_SAMPLE_GAP
    ) {
      samples = []
    }

    samples.push({
      heading,
      time: now
    })

    while (
      samples.length > 1 &&
      now - samples[1].time >= REQUIRED_TIME
    ) {
      samples.shift()
    }

    const movedTooMuch = samples.some(sample =>
      angularDifference(sample.heading, heading)
        > MAX_MOVEMENT
    )

    if (movedTooMuch) {
      samples = [{ heading, time: now }]
    }

    samplesRef.current = samples

    const elapsed = now - samples[0].time
    const nextProgress = Math.min(
      elapsed / REQUIRED_TIME,
      1
    )

    setProgress(nextProgress)
    setIsStable(nextProgress >= 1)

    const timeout = setTimeout(() => {
      samplesRef.current = []
      setProgress(0)
      setIsStable(false)
    }, MAX_SAMPLE_GAP)

    return () => clearTimeout(timeout)
  }, [orientation, isAligned, active, mode, camera])

  return { progress, isStable }
}
