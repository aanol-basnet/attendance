import { useEffect, useRef, useState, useCallback } from 'react';
import { useCamera, USE_PHONE_CAMERA } from '../hooks/useCamera';
import { checkIn }   from '../utils/api';
import styles from './Scanner.module.css';

const SCAN_INTERVAL_MS = 1500; // how often to attempt check-in

export default function Scanner({ onSuccess, onLog }) {
  const { videoRef, imgRef, ready, error, captureFrame } = useCamera();

  const [phase, setPhase]     = useState('scanning');  // scanning | success | fail
  const [message, setMessage] = useState('Position your face in the frame');
  const [result, setResult]   = useState(null);
  const [scanning, setScanning] = useState(false);

  const scanTimerRef = useRef(null);

  // Start scanning when camera is ready
  useEffect(() => {
    if (!ready) return;
    setPhase('scanning');
    setMessage('Position your face in the frame');

    async function attemptCheckIn() {
      if (scanning) return;
      setScanning(true);
      try {
        const blob = await captureFrame();
        if (!blob) { setScanning(false); return; }
        const res = await checkIn({ imageBlob: blob });
        setResult(res);
        setPhase('success');
        clearInterval(scanTimerRef.current);
        onSuccess?.(res);
        onLog?.(res);
      } catch (err) {
        const msg = err.message || 'Check-in failed';
        if (msg.toLowerCase().includes('not recognised') || msg.toLowerCase().includes('not found')) {
          setMessage('Face not recognised — hold still…');
        } else {
          setMessage(`${msg} — retrying…`);
        }
        setScanning(false);
      }
    }

    attemptCheckIn();
    scanTimerRef.current = setInterval(attemptCheckIn, SCAN_INTERVAL_MS);
    return () => clearInterval(scanTimerRef.current);
  }, [ready]);

  function reset() {
    clearInterval(scanTimerRef.current);
    setPhase('scanning');
    setResult(null);
    setScanning(false);
    setMessage('Position your face in the frame');
  }

  const phaseColor = {
    scanning: 'var(--accent)',
    success:  'var(--success)',
    fail:     'var(--danger)',
  }[phase];

  return (
    <div className={styles.wrapper}>
      {/* Camera feed */}
      <div className={styles.cameraBox} style={{ '--phase-color': phaseColor }}>
        {USE_PHONE_CAMERA ? (
          <img
            ref={imgRef}
            className={styles.video}
            alt="Camera feed"
            style={{ transform: 'scaleX(-1)' }}
          />
        ) : (
          <video
            ref={videoRef}
            className={styles.video}
            muted
            playsInline
            style={{ transform: 'scaleX(-1)' }}
          />
        )}

        {/* Corner brackets */}
        <div className={styles.bracket} data-pos="tl" />
        <div className={styles.bracket} data-pos="tr" />
        <div className={styles.bracket} data-pos="bl" />
        <div className={styles.bracket} data-pos="br" />

        {/* Scan line */}
        {phase === 'scanning' && <div className={styles.scanLine} />}

        {/* Face oval guide */}
        <div className={styles.faceGuide} />

        {/* Overlay on success */}
        {phase === 'success' && result && (
          <div className={styles.successOverlay}>
            <div className={styles.successIcon}>✓</div>
            <div className={styles.successName}>{result.name}</div>
            <div className={styles.successDept}>{result.dept}</div>
            {result.already_in
              ? <div className={styles.successNote}>Already checked in today</div>
              : <div className={styles.successTime}>{result.time}</div>
            }
          </div>
        )}

        {error && (
          <div className={styles.errorMsg}>{error}</div>
        )}
      </div>

      {/* Status bar */}
      <div className={styles.statusBar}>
        <span className={styles.statusDot} style={{ background: phaseColor }} />
        <span className={styles.statusMsg} style={{ color: phaseColor }}>{message}</span>
      </div>

      {/* Actions */}
      {phase === 'success' && (
        <button className={styles.resetBtn} onClick={reset}>
          Scan Again
        </button>
      )}
    </div>
  );
}
