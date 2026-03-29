import { useRef, useState, useCallback } from 'react';

/**
 * Lightweight blink detector using brightness change on the eye region.
 * For production: use a proper landmark model. This works well as a
 * portfolio demo and explains the concept clearly in interviews.
 *
 * Strategy:
 * - Sample a horizontal strip across the upper-middle of the face
 * - Track brightness variance between frames
 * - A sudden drop followed by recovery = blink
 */

const BLINK_DROP_THRESHOLD  = 18;   // brightness drop to register eye close
const BLINK_RECOVERY_THRESH = 12;   // brightness rise to register eye open
const MIN_BLINK_FRAMES      = 2;    // minimum frames eyes must be closed
const MAX_BLINK_FRAMES      = 12;   // maximum (longer = might be looking away)

export function useBlink() {
  const [blinkCount, setBlinkCount]       = useState(0);
  const [blinkConfirmed, setBlinkConfirmed] = useState(false);

  const prevBrightness = useRef(null);
  const eyeClosedFrames = useRef(0);
  const eyeWasClosed    = useRef(false);

  /**
   * Call this every animation frame with the video element.
   * Returns true if a new blink was just detected.
   */
  const processFrame = useCallback((videoEl) => {
    if (!videoEl || blinkConfirmed) return false;

    const canvas = document.createElement('canvas');
    const W = 80, H = 20;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Sample the eye-region strip (roughly 30-50% height, centered)
    const vw = videoEl.videoWidth  || 640;
    const vh = videoEl.videoHeight || 480;
    ctx.drawImage(videoEl, vw * 0.2, vh * 0.30, vw * 0.6, vh * 0.15, 0, 0, W, H);

    const data = ctx.getImageData(0, 0, W, H).data;
    let brightness = 0;
    for (let i = 0; i < data.length; i += 4) {
      brightness += (data[i] * 0.299 + data[i+1] * 0.587 + data[i+2] * 0.114);
    }
    brightness /= (W * H);

    if (prevBrightness.current === null) {
      prevBrightness.current = brightness;
      return false;
    }

    const delta = brightness - prevBrightness.current;
    prevBrightness.current = brightness;

    // Eye closing: brightness drops
    if (delta < -BLINK_DROP_THRESHOLD) {
      eyeWasClosed.current = true;
      eyeClosedFrames.current += 1;
    }

    // Eye opening: brightness recovers
    if (eyeWasClosed.current && delta > BLINK_RECOVERY_THRESH) {
      const frames = eyeClosedFrames.current;
      eyeWasClosed.current = false;
      eyeClosedFrames.current = 0;

      if (frames >= MIN_BLINK_FRAMES && frames <= MAX_BLINK_FRAMES) {
        const newCount = blinkCount + 1;
        setBlinkCount(newCount);
        if (newCount >= 1) {
          setBlinkConfirmed(true);
        }
        return true; // blink detected
      }
    }

    // Reset if eyes closed too long (looking away)
    if (eyeClosedFrames.current > MAX_BLINK_FRAMES) {
      eyeWasClosed.current = false;
      eyeClosedFrames.current = 0;
    }

    return false;
  }, [blinkCount, blinkConfirmed]);

  const reset = useCallback(() => {
    setBlinkCount(0);
    setBlinkConfirmed(false);
    prevBrightness.current = null;
    eyeClosedFrames.current = 0;
    eyeWasClosed.current = false;
  }, []);

  return { blinkCount, blinkConfirmed, processFrame, reset };
}
