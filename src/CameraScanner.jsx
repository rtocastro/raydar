import { useEffect, useRef, useState, useMemo } from 'react'
import OrientationGuide from './OrientationGuide'
import { saveScan, loadScans } from './photoStorage'
import SavedScanImage from './SavedScanImage'
import useHeadingStability from './useHeadingStability'
import CalibrationGuide from './CalibrationGuide'
import { getCameraProfile } from './cameraProfiles'
import { getImageFootprint } from './imageFootprint'
import {
    getCameraElevation,
    getCameraDirectionVector,
    getCameraOrientationBasis
} from './cameraGeometry'

import {
    getGeographicOrientationBasis
} from './geographicOrientation'

import { getCameraRoll } from './cameraRoll'

import {
    getExperimentalImageRotation,
    rotateImageBasis
} from './imageOrientation'

import {
    rotateVectorToGeographic,
    getGeographicAngles
} from './geographicDirection'

import { getNorthOffset } from './northReference'

import {
    getMagneticDeclination,
    magneticToTrueHeading
} from './magneticEngine'

import {
    getScreenOrientationAngle,
    getScreenRelativeHeading
} from './screenOrientation'

import SkyHemisphere from './SkyHemisphere'
import useScanPlanning from './useScanPlanning'

export default function CameraScanner({
    targetId,
    location
}) {
    const videoRef = useRef(null)
    const streamRef = useRef(null)

    const cameraSessionRef = useRef(0)


    const [camera, setCamera] = useState('environment')
    const [active, setActive] = useState(false)
    const [error, setError] = useState('')
    const [capturedPhoto, setCapturedPhoto] = useState(null)
    const [orientation, setOrientation] = useState(null)
    const [mode, setMode] = useState('horizon')
    const [captureMetadata, setCaptureMetadata] = useState(null)
    const [savedScans, setSavedScans] = useState([])
    const [savingScan, setSavingScan] = useState(false)
    const [calibration, setCalibration] = useState(null)
    const [orientationInterrupted, setOrientationInterrupted] = useState(false)
    const [showDiagnostics, setShowDiagnostics] = useState(false)
    const [liveVideoDimensions, setLiveVideoDimensions] = useState(null)

    const scanPlanning = useScanPlanning({
        scans: savedScans,
        latitude: location?.latitude ?? null,
        longitude: location?.longitude ?? null
    })

    useEffect(() => {
        return () => {
            streamRef.current?.getTracks().forEach(track => track.stop())
        }
    }, [])

    useEffect(() => {
        return () => {
            if (capturedPhoto) URL.revokeObjectURL(capturedPhoto)
        }
    }, [capturedPhoto])

    useEffect(() => {
        setCalibration(null)
    }, [targetId])

    useEffect(() => {
        let cancelled = false

        async function restoreScans() {
            try {
                const scans = await loadScans(targetId)
                if (!cancelled) setSavedScans(scans)
            } catch (error) {
                console.error('Could not load scans:', error)
            }
        }

        restoreScans()

        return () => {
            cancelled = true
        }
    }, [targetId])

    useEffect(() => {
        function handleVisibilityChange() {
            if (document.visibilityState === 'hidden') {
                cameraSessionRef.current += 1

                streamRef.current?.getTracks().forEach(
                    track => track.stop()
                )

                streamRef.current = null

                if (videoRef.current) {
                    videoRef.current.srcObject = null
                }

                setActive(false)
                setCalibration(null)
                setOrientation(null)
                setOrientationInterrupted(true)
            }
        }

        document.addEventListener(
            'visibilitychange',
            handleVisibilityChange
        )

        return () => {
            document.removeEventListener(
                'visibilitychange',
                handleVisibilityChange
            )
        }
    }, [])

    async function startCamera(facingMode = camera) {
        setError('')

        const sessionId = ++cameraSessionRef.current

        streamRef.current?.getTracks().forEach(track => track.stop())
        streamRef.current = null
        setActive(false)

        if (!navigator.mediaDevices?.getUserMedia) {
            setError('Camera access requires HTTPS or a supported browser.')
            return
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: false,
                video: {
                    facingMode: { ideal: facingMode },
                    width: { ideal: 1280 },
                    height: { ideal: 720 }
                }
            })

            if (
                sessionId !== cameraSessionRef.current ||
                document.visibilityState === 'hidden'
            ) {
                stream.getTracks().forEach(track => track.stop())
                return
            }

            streamRef.current = stream

            if (videoRef.current) {
                videoRef.current.srcObject = stream
                await videoRef.current.play()
            }

            if (sessionId !== cameraSessionRef.current) {
                stream.getTracks().forEach(track => track.stop())
                return
            }

            setActive(true)
        } catch (err) {
            console.error('Camera error:', err)
            setError('Could not open the camera. Check browser permissions.')
        }
    }

    function stopCamera() {
        cameraSessionRef.current += 1
        streamRef.current?.getTracks().forEach(track => track.stop())
        streamRef.current = null

        if (videoRef.current) {
            videoRef.current.srcObject = null
        }

        setActive(false)
    }

    async function switchCamera() {
        const next = camera === 'environment' ? 'user' : 'environment'
        setCamera(next)
        await startCamera(next)
    }


    function capturePhoto() {
        const video = videoRef.current
        if (!video || !video.videoWidth) return

        const canvas = document.createElement('canvas')
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight

        const context = canvas.getContext('2d')
        if (!context) return

        context.drawImage(video, 0, 0)

        const capturedAt = new Date().toISOString()

        const imageOrientationMetadata = {
            screenAngle: getScreenOrientationAngle(),
            screenType: window.screen.orientation?.type ?? null,
            imageWidth: canvas.width,
            imageHeight: canvas.height,
            imageRotationVerified: false
        }

        const videoTrack = streamRef.current?.getVideoTracks()[0]
        const trackSettings = videoTrack?.getSettings?.() ?? {}


        const imageRotationCorrection =
            getExperimentalImageRotation({
                camera: trackSettings.facingMode ?? camera,
                screenAngle: imageOrientationMetadata.screenAngle,
                imageWidth: canvas.width,
                imageHeight: canvas.height,
                useExperimentalMapping:
                    import.meta.env.VITE_EXPERIMENTAL_IMAGE_ROTATION === 'true'
            })

        const capturedNativeBasis = orientation
            ? getCameraOrientationBasis(
                orientation.alpha,
                orientation.beta,
                orientation.gamma,
                trackSettings.facingMode ?? camera
            )
            : null

        const correctedImageBasis =
            Number.isFinite(imageRotationCorrection)
                ? rotateImageBasis(
                    capturedNativeBasis,
                    imageRotationCorrection
                )
                : null

        const geographicImageBasis =
            getGeographicOrientationBasis(
                correctedImageBasis,
                calibration?.northOffset
            )

        const correctedImageRoll =
            getCameraRoll(correctedImageBasis)

        const geographicImageRoll =
            getCameraRoll(geographicImageBasis)


        const cameraProfile = getCameraProfile({
            camera: trackSettings.facingMode ?? camera,
            width: canvas.width,
            height: canvas.height,
            zoom: trackSettings.zoom,
            useExperimentalProfile: import.meta.env.VITE_EXPERIMENTAL_CAMERA_PROFILES === 'true'
        })

        const cameraIntrinsics = {
            imageWidth: canvas.width,
            imageHeight: canvas.height,
            aspectRatio: canvas.width / canvas.height,

            streamWidth: trackSettings.width ?? null,
            streamHeight: trackSettings.height ?? null,
            streamAspectRatio: trackSettings.aspectRatio ?? null,

            facingMode: trackSettings.facingMode ?? camera,
            frameRate: trackSettings.frameRate ?? null,
            zoom: trackSettings.zoom ?? null,

            horizontalFov: cameraProfile?.horizontalFov ?? null,
            verticalFov: cameraProfile?.verticalFov ?? null,
            diagonalFov: cameraProfile?.diagonalFov ?? null,

            profileName: cameraProfile?.name ?? null,
            fovStatus: cameraProfile?.status ?? 'uncalibrated',
            fovCalibrated: cameraProfile?.calibrated ?? false
        }


        const imageFootprint = getImageFootprint({
            basis: geographicImageBasis,
            horizontalFov: cameraIntrinsics.horizontalFov,
            verticalFov: cameraIntrinsics.verticalFov
        })


        const geographicPose = {
            azimuth: geographicAngles?.azimuth ?? null,
            elevation: geographicAngles?.elevation ?? null,
            directionVector: geographicVector
                ? { ...geographicVector }
                : null,
            northOffset: calibration?.northOffset ?? null,
            magneticDeclination: magneticDeclination ?? null,
            estimatedTrueHeading: estimatedTrueHeading ?? null,
            reference: Number.isFinite(calibration?.northOffset)
                ? 'estimated-true-north'
                : null
        }

        canvas.toBlob(blob => {
            if (!blob) return

            const url = URL.createObjectURL(blob)
            setCapturedPhoto(url)

            setCaptureMetadata({
                targetId,
                mode,
                camera,
                capturedAt,
                geographicPose,
                cameraIntrinsics,

                imageFootprint,
                imageFootprintStatus: imageFootprint
                    ? 'experimental'
                    : 'unavailable',
                imageFootprintVerified: false,

                imageOrientation: {
                    ...imageOrientationMetadata,
                    rotationCorrection: imageRotationCorrection,
                    nativeRoll: getCameraRoll(capturedNativeBasis),
                    correctedRoll: correctedImageRoll,
                    geographicRoll: geographicImageRoll,
                    nativeBasis: capturedNativeBasis,
                    correctedBasis: correctedImageBasis,
                    geographicBasis: geographicImageBasis,
                    rotationStatus:
                        Number.isFinite(imageRotationCorrection)
                            ? 'experimental'
                            : 'unavailable',
                    imageRotationVerified: false
                },

                scanMethod: calibration?.method ?? 'manual',

                orientationCheck: calibration?.method === 'guided'
                    ? { ...calibration }
                    : null,

                headingStableAtCapture: isStable,

                geographicallyVerified: false,

                orientation: orientation
                    ? {
                        beta: orientation.beta,
                        gamma: orientation.gamma,
                        alpha: orientation.alpha ?? null,
                        compassHeading: orientation.compassHeading ?? null,
                        compassAccuracy: orientation.compassAccuracy ?? null,
                        headingReference: orientation.compassHeading != null
                            ? 'magnetic'
                            : null,
                        absolute: orientation.absolute ?? false
                    }
                    : null

            })
        }, 'image/jpeg', 0.9)
    }



    useEffect(() => {
        const video = videoRef.current

        if (!active || !video) {
            setLiveVideoDimensions(null)
            return
        }

        function updateVideoDimensions() {
            const width = video.videoWidth
            const height = video.videoHeight

            if (width <= 0 || height <= 0) {
                setLiveVideoDimensions(null)
                return
            }

            setLiveVideoDimensions(previous => {
                if (
                    previous?.width === width &&
                    previous?.height === height
                ) {
                    return previous
                }

                return {
                    width,
                    height,
                    aspectRatio: width / height,
                    orientation:
                        width > height
                            ? 'landscape'
                            : height > width
                                ? 'portrait'
                                : 'unknown'
                }
            })
        }

        video.addEventListener(
            'loadedmetadata',
            updateVideoDimensions
        )

        video.addEventListener(
            'resize',
            updateVideoDimensions
        )

        updateVideoDimensions()

        return () => {
            video.removeEventListener(
                'loadedmetadata',
                updateVideoDimensions
            )

            video.removeEventListener(
                'resize',
                updateVideoDimensions
            )
        }
    }, [active, camera])



    const magneticDeclination = useMemo(
        () => getMagneticDeclination(location),
        [location]
    )

    const estimatedTrueHeading = magneticToTrueHeading(
        orientation?.compassHeading,
        magneticDeclination
    )

    const targetBeta = mode === 'horizon' ? 90 : 0

    const betaError = orientation
        ? orientation.beta - targetBeta
        : 0

    const gammaError = orientation?.gamma ?? 0

    const isAligned =
        orientation !== null &&
        Math.abs(betaError) <= 5 &&
        Math.abs(gammaError) <= 5

    const bubbleX = Math.max(-40, Math.min(40, gammaError * 1.2))
    const bubbleY = Math.max(-40, Math.min(40, betaError * 1.2))

    const { progress, isStable } = useHeadingStability(
        orientation,
        isAligned,
        active,
        mode,
        camera
    )

    const cameraElevation = orientation
        ? getCameraElevation(
            orientation.beta,
            orientation.gamma,
            camera
        )
        : null

    const cameraDirectionVector = orientation
        ? getCameraDirectionVector(
            orientation.alpha,
            orientation.beta,
            orientation.gamma,
            camera
        )
        : null

    const geographicVector = rotateVectorToGeographic(
        cameraDirectionVector,
        calibration?.northOffset
    )

    const geographicAngles = getGeographicAngles(
        geographicVector
    )


    const nativeCameraBasis = orientation
        ? getCameraOrientationBasis(
            orientation.alpha,
            orientation.beta,
            orientation.gamma,
            camera
        )
        : null

    const geographicCameraBasis =
        getGeographicOrientationBasis(
            nativeCameraBasis,
            calibration?.northOffset
        )

    const nativeCameraRoll =
        getCameraRoll(nativeCameraBasis)

    const geographicCameraRoll =
        getCameraRoll(geographicCameraBasis)


    const liveTrackSettings = active
        ? streamRef.current?.getVideoTracks()[0]?.getSettings?.() ?? {}
        : {}

    const liveScreenAngle = getScreenOrientationAngle()

    const liveImageRotationCorrection =
        active && liveVideoDimensions
            ? getExperimentalImageRotation({
                camera: liveTrackSettings.facingMode ?? camera,
                screenAngle: liveScreenAngle,
                imageWidth: liveVideoDimensions.width,
                imageHeight: liveVideoDimensions.height,
                useExperimentalMapping:
                    import.meta.env.VITE_EXPERIMENTAL_IMAGE_ROTATION === 'true'
            })
            : null


    const liveNativeImageBasis =
        active && orientation
            ? getCameraOrientationBasis(
                orientation.alpha,
                orientation.beta,
                orientation.gamma,
                liveTrackSettings.facingMode ?? camera
            )
            : null

    const liveCorrectedImageBasis =
        liveNativeImageBasis &&
            Number.isFinite(liveImageRotationCorrection)
            ? rotateImageBasis(
                liveNativeImageBasis,
                liveImageRotationCorrection
            )
            : null

    const liveGeographicImageBasis =
        liveCorrectedImageBasis &&
            Number.isFinite(calibration?.northOffset)
            ? getGeographicOrientationBasis(
                liveCorrectedImageBasis,
                calibration.northOffset
            )
            : null


    const liveCorrectedImageRoll =
        liveCorrectedImageBasis
            ? getCameraRoll(liveCorrectedImageBasis)
            : null

    const liveGeographicImageRoll =
        liveGeographicImageBasis
            ? getCameraRoll(liveGeographicImageBasis)
            : null



    return (
        <section className={`camera-scanner ${showDiagnostics ? 'show-diagnostics' : ''
            }`}>
            <h3>📷 Raydar Live Scanner</h3>

            <p>
                Preview the sky from your growing spot.
                Rear camera is recommended for scanning surroundings.
            </p>

            <OrientationGuide
                mode={mode}
                onModeChange={setMode}
                onOrientationChange={setOrientation}
            />

            {orientationInterrupted && !calibration && (
                <p role="status" className="orientation-warning">
                    Your scanning session was interrupted.
                    Please complete a new orientation check
                    to restore your geographic reference.
                </p>
            )}

            {!calibration ? (

                <CalibrationGuide
                    key={targetId}
                    orientation={orientation}
                    onComplete={(result) => {
                        setOrientationInterrupted(false)
                        const northOffset = getNorthOffset(
                            orientation?.alpha ?? null,
                            estimatedTrueHeading
                        )

                        setCalibration({
                            ...result,
                            method: 'guided',
                            referenceAlpha: orientation?.alpha ?? null,
                            referenceTrueHeading: estimatedTrueHeading,
                            northOffset
                        })

                        startCamera()
                    }}
                    onSkip={() => {
                        setOrientationInterrupted(false)
                        setCalibration({
                            method: 'manual',
                            checkedAt: null
                        })
                        startCamera()
                    }}
                />

            ) : (
                <div className="calibration-summary">
                    <strong>
                        {calibration.method === 'manual'
                            ? 'Manual scanning · Unverified'
                            : '✓ Orientation check complete'}
                    </strong>

                    <button
                        type="button"
                        onClick={() => {
                            stopCamera()
                            setCalibration(null)
                        }}
                    >
                        {calibration.method === 'manual'
                            ? 'Check orientation'
                            : 'Recalibrate'}
                    </button>
                </div>
            )}



            <div className="compass-diagnostic">
                <h4>🧭 Compass Diagnostic</h4>

                <p>
                    Screen orientation angle:{' '}
                    {window.screen.orientation?.angle
                        ?? window.orientation
                        ?? 'Unavailable'}°
                </p>

                <p>
                    Screen orientation type:{' '}
                    {window.screen.orientation?.type
                        ?? 'Unavailable'}
                </p>


                <p>
                    Live image resolution:{' '}
                    {liveVideoDimensions
                        ? `${liveVideoDimensions.width} × ${liveVideoDimensions.height}`
                        : 'Unavailable'}
                </p>

                <p>
                    Live image orientation:{' '}
                    {liveVideoDimensions?.orientation ?? 'Unavailable'}
                </p>

                <p>
                    Live image aspect ratio:{' '}
                    {liveVideoDimensions?.aspectRatio.toFixed(3)
                        ?? 'Unavailable'}
                </p>


                <p>
                    Live image rotation correction:{' '}
                    {Number.isFinite(liveImageRotationCorrection)
                        ? `${liveImageRotationCorrection}°`
                        : 'Unavailable'}
                </p>


                <p>
                    Live native image basis:{' '}
                    {liveNativeImageBasis
                        ? 'Available'
                        : 'Unavailable'}
                </p>

                <p>
                    Live corrected image basis:{' '}
                    {liveCorrectedImageBasis
                        ? 'Available'
                        : 'Unavailable'}
                </p>

                <p>
                    Live geographic image basis:{' '}
                    {liveGeographicImageBasis
                        ? 'Available'
                        : 'Unavailable'}
                </p>


                <p>
                    Live corrected photographic roll:{' '}
                    {Number.isFinite(liveCorrectedImageRoll)
                        ? `${liveCorrectedImageRoll.toFixed(2)}°`
                        : 'Unavailable'}
                </p>

                <p>
                    Live geographic photographic roll:{' '}
                    {Number.isFinite(liveGeographicImageRoll)
                        ? `${liveGeographicImageRoll.toFixed(2)}°`
                        : 'Unavailable'}
                </p>

                <small>
                    Live photographic orientation · Experimental · Unverified
                </small>



                <small>
                    Live image rotation mapping · Experimental · Unverified
                </small>



                <p>
                    Magnetic declination:{' '}
                    {magneticDeclination !== null
                        ? `${magneticDeclination.toFixed(2)}°`
                        : 'Unavailable'}
                </p>

                <p>
                    Estimated true heading:{' '}
                    {estimatedTrueHeading !== null
                        ? `${estimatedTrueHeading.toFixed(2)}°`
                        : 'Unavailable'}
                </p>

                <p>
                    Screen-relative heading:{' '}
                    {getScreenRelativeHeading(
                        estimatedTrueHeading,
                        getScreenOrientationAngle()
                    )?.toFixed(2) ?? 'Unavailable'}°
                </p>

                <p>
                    Camera elevation: {
                        cameraElevation !== null
                            ? `${cameraElevation.toFixed(2)}°`
                            : 'Unavailable'
                    }
                </p>
                <p>
                    North reference offset:{' '}
                    {Number.isFinite(calibration?.northOffset)
                        ? `${calibration.northOffset.toFixed(2)}°`
                        : 'Not established'}
                </p>

                <p>
                    Camera azimuth:{' '}
                    {Number.isFinite(geographicAngles?.azimuth)
                        ? `${geographicAngles.azimuth.toFixed(2)}°`
                        : 'Unavailable'}
                </p>

                <p>
                    Geographic elevation:{' '}
                    {Number.isFinite(geographicAngles?.elevation)
                        ? `${geographicAngles.elevation.toFixed(2)}°`
                        : 'Unavailable'}
                </p>

                <p>
                    Native camera basis:{' '}
                    {nativeCameraBasis
                        ? 'Available'
                        : 'Unavailable'}
                </p>

                <p>
                    Geographic camera basis:{' '}
                    {geographicCameraBasis
                        ? 'Available'
                        : 'Unavailable'}
                </p>

                <p>
                    Native camera roll:{' '}
                    {Number.isFinite(nativeCameraRoll)
                        ? `${nativeCameraRoll.toFixed(2)}°`
                        : 'Unavailable'}
                </p>

                <p>
                    Geographic native-axis roll:{' '}
                    {Number.isFinite(geographicCameraRoll)
                        ? `${geographicCameraRoll.toFixed(2)}°`
                        : 'Unavailable'}
                </p>

                <small>
                    Native-axis roll only.
                    Browser image rotation correction pending.
                </small>



                <small>
                    Experimental WMM2025 heading correction.
                </small>

                <p>
                    Location: {location?.name ?? 'Not selected'}
                </p>

                <p>
                    Latitude: {location?.latitude?.toFixed(4) ?? 'N/A'}
                </p>

                <p>
                    Longitude: {location?.longitude?.toFixed(4) ?? 'N/A'}
                </p>

                <p>
                    Compass heading:{' '}
                    {orientation?.compassHeading != null
                        ? `${orientation.compassHeading.toFixed(1)}°`
                        : 'Unavailable'}
                </p>

                <p>
                    Compass accuracy:{' '}
                    {orientation?.compassAccuracy != null &&
                        orientation.compassAccuracy >= 0
                        ? `±${orientation.compassAccuracy.toFixed(1)}°`
                        : 'Unavailable'}
                </p>

                <p>
                    Alpha: {orientation?.alpha != null
                        ? `${orientation.alpha.toFixed(1)}°`
                        : 'Unavailable'}
                </p>

                <p>
                    Absolute orientation: {
                        orientation?.absolute ? 'Yes' : 'No / unknown'
                    }
                </p>
            </div>




            <div
                className="camera-preview"
                hidden={!calibration}
            >
                <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    style={{
                        display: active ? 'block' : 'none',
                        transform: camera === 'user' ? 'scaleX(-1)' : 'none'
                    }}
                />


                {active && (
                    <div className="camera-alignment-overlay">

                        <div className="camera-status">
                            {calibration?.method === 'manual'
                                ? 'Manual capture · Unverified orientation'
                                : !orientation
                                    ? 'Enable motion sensors for alignment'
                                    : !isAligned
                                        ? 'Move your phone to center the bubble'
                                        : !Number.isFinite(orientation.compassHeading)
                                            ? 'Waiting for compass'
                                            : !Number.isFinite(orientation.compassAccuracy) ||
                                                orientation.compassAccuracy < 0 ||
                                                orientation.compassAccuracy > 10
                                                ? 'Checking compass accuracy'
                                                : !isStable
                                                    ? 'Hold steady...'
                                                    : '✓ Ready to capture'}
                        </div>

                        {isAligned && (
                            <div className="scanner-stability-track">
                                <div
                                    className={`scanner-stability-fill ${isStable ? 'stable' : ''
                                        }`}
                                    style={{
                                        width: `${progress * 100}%`
                                    }}
                                />
                            </div>
                        )}



                        {orientation && (
                            <div className="camera-crosshair">
                                <div
                                    className={`camera-bubble ${isStable ? 'aligned' : ''}`}
                                    style={{
                                        transform: `translate(${bubbleX}px, ${bubbleY}px)`
                                    }}
                                />
                            </div>
                        )}

                        <div className="camera-angle-readings">
                            {orientation
                                ? `${orientation.beta.toFixed(1)}° tilt · ${orientation.gamma.toFixed(1)}° roll`
                                : 'Orientation unavailable'}
                        </div>
                    </div>
                )}


                {!active && (
                    <p className="camera-placeholder">
                        Camera is off
                    </p>
                )}
            </div>

            <div
                className="camera-actions"
                hidden={!calibration}
            >
                {!active ? (
                    <button onClick={() => startCamera()}>
                        Open camera
                    </button>
                ) : (
                    <>
                        <button onClick={capturePhoto}>
                            📸 Capture
                        </button>

                        <button onClick={switchCamera}>
                            🔄 Switch camera
                        </button>

                        <button onClick={stopCamera}>
                            Stop camera
                        </button>
                    </>
                )}
            </div>

            {error && <p className="camera-error">{error}</p>}

            {capturedPhoto && (
                <div className="camera-capture">
                    <h4>Captured photo</h4>
                    <img src={capturedPhoto} alt="Captured sky scan" />
                    <p>
                        {mode === 'horizon'
                            ? 'Hold your phone upright to scan trees and buildings.'
                            : 'Hold your phone flat, screen facing upward, to scan overhead.'}
                    </p>
                </div>


            )}

            {captureMetadata && (
                <div className="capture-metadata">
                    <h4>Capture details</h4>


                    {captureMetadata.imageFootprint && (
                        <div className="image-footprint-details">
                            <h4>Geographic image footprint</h4>

                            {Object.entries(
                                captureMetadata.imageFootprint
                            ).map(([name, point]) => (
                                <div key={name}>
                                    <strong>{name}</strong>

                                    <p>
                                        Azimuth:{' '}
                                        {Number.isFinite(point.azimuth)
                                            ? `${point.azimuth.toFixed(2)}°`
                                            : 'Undefined'}
                                    </p>

                                    <p>
                                        Elevation:{' '}
                                        {Number.isFinite(point.elevation)
                                            ? `${point.elevation.toFixed(2)}°`
                                            : 'Unavailable'}
                                    </p>
                                </div>
                            ))}

                            <small>
                                Experimental projection · Unverified
                            </small>
                        </div>
                    )}


                    {captureMetadata.imageOrientation && (
                        <div className="image-orientation-details">
                            <p>
                                Captured screen angle:{' '}
                                {captureMetadata.imageOrientation.screenAngle != null
                                    ? `${captureMetadata.imageOrientation.screenAngle}°`
                                    : 'Unavailable'}
                            </p>

                            <p>
                                Captured screen type:{' '}
                                {captureMetadata.imageOrientation.screenType
                                    ?? 'Unavailable'}
                            </p>

                            <p>
                                Image orientation:{' '}
                                {captureMetadata.imageOrientation.imageWidth >
                                    captureMetadata.imageOrientation.imageHeight
                                    ? 'Landscape'
                                    : 'Portrait'}
                            </p>


                            <p>
                                Image rotation correction:{' '}
                                {Number.isFinite(
                                    captureMetadata.imageOrientation.rotationCorrection
                                )
                                    ? `${captureMetadata.imageOrientation.rotationCorrection}°`
                                    : 'Unavailable'}
                            </p>

                            <p>
                                Native camera roll:{' '}
                                {Number.isFinite(
                                    captureMetadata.imageOrientation.nativeRoll
                                )
                                    ? `${captureMetadata.imageOrientation.nativeRoll.toFixed(2)}°`
                                    : 'Unavailable'}
                            </p>

                            <p>
                                Corrected photographic roll:{' '}
                                {Number.isFinite(
                                    captureMetadata.imageOrientation.correctedRoll
                                )
                                    ? `${captureMetadata.imageOrientation.correctedRoll.toFixed(2)}°`
                                    : 'Unavailable'}
                            </p>

                            <p>
                                Geographic photographic roll:{' '}
                                {Number.isFinite(
                                    captureMetadata.imageOrientation.geographicRoll
                                )
                                    ? `${captureMetadata.imageOrientation.geographicRoll.toFixed(2)}°`
                                    : 'Unavailable'}
                            </p>

                            <small>
                                Image rotation mapping ·{' '}
                                {captureMetadata.imageOrientation.rotationStatus === 'experimental'
                                    ? 'Experimental · Unverified'
                                    : 'Unavailable'}
                            </small>

                        </div>
                    )}

                    {captureMetadata.cameraIntrinsics && (
                        <div className="camera-intrinsics">
                            <p>
                                Resolution:{' '}
                                {captureMetadata.cameraIntrinsics.imageWidth}
                                {' × '}
                                {captureMetadata.cameraIntrinsics.imageHeight}
                            </p>

                            <p>
                                Aspect ratio:{' '}
                                {captureMetadata.cameraIntrinsics.aspectRatio.toFixed(3)}
                            </p>

                            <p>
                                Frame rate:{' '}
                                {captureMetadata.cameraIntrinsics.frameRate ?? 'Unavailable'}
                            </p>

                            <p>
                                Zoom:{' '}
                                {captureMetadata.cameraIntrinsics.zoom ?? 'Unavailable'}
                            </p>


                            {captureMetadata.cameraIntrinsics.fovStatus === 'experimental' ? (
                                <div className="camera-fov-details">
                                    <strong>
                                        {captureMetadata.cameraIntrinsics.profileName}
                                    </strong>

                                    <p>
                                        Horizontal FOV:{' '}
                                        {captureMetadata.cameraIntrinsics.horizontalFov.toFixed(2)}°
                                    </p>

                                    <p>
                                        Vertical FOV:{' '}
                                        {captureMetadata.cameraIntrinsics.verticalFov.toFixed(2)}°
                                    </p>

                                    <p>
                                        Diagonal FOV:{' '}
                                        {captureMetadata.cameraIntrinsics.diagonalFov.toFixed(2)}°
                                    </p>

                                    <small>
                                        Experimental optical estimate · Unverified
                                    </small>
                                </div>
                            ) : (
                                <small>
                                    Field of view: Not calibrated
                                </small>
                            )}

                        </div>
                    )}

                    <p>
                        Camera azimuth:{' '}
                        {captureMetadata.geographicPose?.azimuth?.toFixed(2)
                            ?? 'Unavailable'}°
                    </p>

                    <p>
                        Geographic elevation:{' '}
                        {captureMetadata.geographicPose?.elevation?.toFixed(2)
                            ?? 'Unavailable'}°
                    </p>
                    <p>Mode: {captureMetadata.mode}</p>
                    <p>Camera: {captureMetadata.camera}</p>
                    <p>
                        Tilt: {captureMetadata.orientation?.beta?.toFixed(1) ?? 'N/A'}°
                    </p>
                    <p>
                        Roll: {captureMetadata.orientation?.gamma?.toFixed(1) ?? 'N/A'}°
                    </p>


                    <p>
                        Compass heading:{' '}
                        {captureMetadata.orientation?.compassHeading != null
                            ? `${captureMetadata.orientation.compassHeading.toFixed(1)}°`
                            : 'Unavailable'}
                    </p>

                    <p>
                        Compass accuracy:{' '}
                        {captureMetadata.orientation?.compassAccuracy != null &&
                            captureMetadata.orientation.compassAccuracy >= 0
                            ? `±${captureMetadata.orientation.compassAccuracy.toFixed(1)}°`
                            : 'Unavailable'}
                    </p>

                    <small>
                        Sensor readings are uncalibrated. Compass direction
                        has not yet been verified.
                    </small>
                </div>
            )}


            {capturedPhoto && captureMetadata && (
                <button
                    type="button"
                    disabled={savingScan}
                    onClick={async () => {
                        setSavingScan(true)

                        try {
                            const response = await fetch(capturedPhoto)
                            const blob = await response.blob()

                            const scan = {
                                id: crypto.randomUUID(),
                                ...captureMetadata,
                                image: blob
                            }

                            await saveScan(scan)

                            setSavedScans(previous => [scan, ...previous])
                            setCapturedPhoto(null)
                            setCaptureMetadata(null)
                        } catch (error) {
                            console.error('Could not save scan:', error)
                            alert('Could not save scan. Please try again.')
                        } finally {
                            setSavingScan(false)
                        }
                    }}
                >
                    {savingScan ? 'Saving...' : '💾 Save this scan'}
                </button>
            )}

            {savedScans.length > 0 && (
                <div className="saved-scans">

                    <SkyHemisphere
                        scans={savedScans}
                        planning={scanPlanning}
                    />

                    <h4>Saved scans ({savedScans.length})</h4>

                    {savedScans.map(scan => (
                        <div key={scan.id} className="saved-scan-card">
                            <SavedScanImage
                                blob={scan.image}
                                alt={`${scan.mode} scan`}
                            />

                            <div>
                                <strong>
                                    {scan.mode === 'horizon'
                                        ? '🌳 Horizon'
                                        : '☀️ Overhead'}
                                </strong>

                                <p>
                                    {scan.camera === 'environment'
                                        ? 'Rear camera'
                                        : 'Front camera'}
                                </p>

                                <p className="scan-method-label">
                                    {scan.scanMethod === 'guided'
                                        ? 'Orientation-checked scan'
                                        : scan.scanMethod === 'manual'
                                            ? 'Manual scan'
                                            : 'Legacy scan'}

                                    {' · Unverified'}
                                </p>

                                <small>
                                    Tilt: {scan.orientation?.beta?.toFixed(1) ?? 'N/A'}°
                                </small>

                                {scan.imageOrientation && (
                                    <div className="saved-image-orientation">
                                        <p>
                                            Photographic roll:{' '}
                                            {Number.isFinite(scan.imageOrientation.geographicRoll)
                                                ? `${scan.imageOrientation.geographicRoll.toFixed(2)}°`
                                                : 'Unavailable'}
                                        </p>

                                        <p>
                                            Geographic image basis:{' '}
                                            {scan.imageOrientation.geographicBasis
                                                ? 'Available'
                                                : 'Not recorded'}
                                        </p>

                                        <small>
                                            Experimental orientation · Unverified
                                        </small>
                                    </div>
                                )}


                                {scan.imageFootprint && (
                                    <details className="saved-image-footprint">
                                        <summary>
                                            Geographic footprint
                                        </summary>

                                        {Object.entries(scan.imageFootprint).map(
                                            ([name, point]) => (
                                                <div key={name}>
                                                    <strong>{name}</strong>

                                                    <p>
                                                        Azimuth:{' '}
                                                        {Number.isFinite(point.azimuth)
                                                            ? `${point.azimuth.toFixed(2)}°`
                                                            : 'Undefined'}
                                                    </p>

                                                    <p>
                                                        Elevation:{' '}
                                                        {Number.isFinite(point.elevation)
                                                            ? `${point.elevation.toFixed(2)}°`
                                                            : 'Unavailable'}
                                                    </p>
                                                </div>
                                            )
                                        )}

                                        <small>
                                            Experimental projection · Unverified
                                        </small>
                                    </details>
                                )}


                                {scan.cameraIntrinsics?.fovStatus === 'experimental' && (
                                    <div className="saved-camera-fov">
                                        <p>
                                            Horizontal FOV:{' '}
                                            {scan.cameraIntrinsics.horizontalFov.toFixed(2)}°
                                        </p>

                                        <p>
                                            Vertical FOV:{' '}
                                            {scan.cameraIntrinsics.verticalFov.toFixed(2)}°
                                        </p>

                                        <p>
                                            Diagonal FOV:{' '}
                                            {scan.cameraIntrinsics.diagonalFov.toFixed(2)}°
                                        </p>

                                        <small>
                                            Experimental optics · Unverified
                                        </small>
                                    </div>
                                )}


                                {scan.geographicPose && (
                                    <div className="saved-geographic-pose">
                                        <p>
                                            Azimuth:{' '}
                                            {Number.isFinite(scan.geographicPose.azimuth)
                                                ? `${scan.geographicPose.azimuth.toFixed(2)}°`
                                                : 'Unavailable'}
                                        </p>

                                        <p>
                                            Elevation:{' '}
                                            {Number.isFinite(scan.geographicPose.elevation)
                                                ? `${scan.geographicPose.elevation.toFixed(2)}°`
                                                : 'Unavailable'}
                                        </p>

                                        <small>
                                            Geographic estimate · Unverified
                                        </small>
                                    </div>
                                )}

                                <p>
                                    Heading:{' '}
                                    {scan.orientation?.compassHeading != null
                                        ? `${scan.orientation.compassHeading.toFixed(1)}°`
                                        : 'Not recorded'}
                                </p>

                                <small>
                                    {scan.orientation?.compassAccuracy != null &&
                                        scan.orientation.compassAccuracy >= 0
                                        ? `Compass accuracy: ±${scan.orientation.compassAccuracy.toFixed(1)}°`
                                        : 'Compass accuracy unavailable'}
                                </small>

                            </div>
                        </div>
                    ))}
                </div>
            )}

            <button
                type="button"
                className="diagnostics-toggle"
                onClick={() => setShowDiagnostics(previous => !previous)}
            >
                {showDiagnostics
                    ? 'Hide sensor diagnostics'
                    : 'Show sensor diagnostics'}
            </button>

        </section>
    )
}
