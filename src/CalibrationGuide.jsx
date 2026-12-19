
import useHeadingStability from './useHeadingStability'

export default function CalibrationGuide({
    orientation,
    onComplete,
    onSkip
}) {
    const hasMotion =
        Number.isFinite(orientation?.beta) &&
        Number.isFinite(orientation?.gamma)

    const hasCompass =
        Number.isFinite(orientation?.compassHeading)

    const accuracy = orientation?.compassAccuracy

    const hasAccuracy =
        Number.isFinite(accuracy) &&
        accuracy >= 0 &&
        accuracy <= 10

    const isFlat =
        hasMotion &&
        Math.abs(orientation.beta) <= 5 &&
        Math.abs(orientation.gamma) <= 5

    const { progress, isStable } = useHeadingStability(
        orientation,
        isFlat,
        true,
        'calibration',
        'none'
    )

    const bubbleX = Math.max(
        -35,
        Math.min(35, (orientation?.gamma ?? 0) * 2)
    )

    const bubbleY = Math.max(
        -35,
        Math.min(35, (orientation?.beta ?? 0) * 2)
    )

    const ready =
        isFlat && hasCompass && hasAccuracy && isStable

    const status = !hasMotion
        ? 'Enable motion sensors to begin.'
        : !isFlat
            ? 'Hold your phone flat.'
            : !hasCompass
                ? 'Waiting for compass readings...'
                : !hasAccuracy
                    ? 'Checking compass accuracy...'
                    : !isStable
                        ? 'Hold steady...'
                        : 'Orientation check complete!'

    return (
        <section className="calibration-guide">
            <span className="calibration-eyebrow">
                RAYDAR · ORIENTATION SETUP
            </span>

            <h3>
                {ready
                    ? 'You’re ready!'
                    : 'Let’s get oriented'}
            </h3>

            <p>
                Hold your phone flat with the screen
                facing upward, away from metal objects.
                You don’t need to find north.
            </p>

            <div className="calibration-phone">
                <div className="calibration-phone-screen">
                    <div className="calibration-level">
                        <div
                            className={`calibration-bubble ${ready ? 'ready' : ''
                                }`}
                            style={{
                                transform:
                                    `translate(${bubbleX}px, ${bubbleY}px)`
                            }}
                        />
                    </div>
                </div>
            </div>

            <div className="calibration-checks">
                <p>
                    {hasMotion ? '✓' : '○'} Motion sensors
                </p>

                <p>
                    {hasCompass ? '✓' : '○'} Compass detected
                </p>

                <p>
                    {isFlat ? '✓' : '○'} Phone aligned
                </p>

                <p>
                    {ready ? '✓' : '○'} Heading stable
                </p>
            </div>

            <div className="calibration-progress">
                <div
                    style={{
                        width: `${progress * 100}%`
                    }}
                />
            </div>

            <p className="calibration-status" role="status">
                {status}
            </p>

            <button
                type="button"
                className="calibration-continue"
                disabled={!ready}
                onClick={() => onComplete({
                    heading: orientation.compassHeading,
                    accuracy,
                    beta: orientation.beta,
                    gamma: orientation.gamma,
                    checkedAt: new Date().toISOString()
                })}
            >
                Begin scanning →
            </button>

            <button
                type="button"
                className="calibration-skip"
                onClick={onSkip}
            >
                Continue without orientation check
            </button>

            <small className="calibration-skip-note">
                You can still take photos, but their
                geographic orientation will be unverified.
            </small>

        </section>
    )
}
