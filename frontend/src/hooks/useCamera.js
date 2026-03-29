import { useEffect, useRef, useState, useCallback } from 'react';

// ── CONFIG ────────────────────────────────────────────────────────
// To use your phone camera:
//   1. Install "IP Webcam" app on Android
//   2. Tap "Start server" — note the IP address shown
//   3. Set USE_PHONE_CAMERA to true
//   4. Set PHONE_IP to your phone's IP (keep the port :8080)

export const USE_PHONE_CAMERA = true;
const PHONE_IP         = 'http://192.168.1.66:8080';
const PROXY_ENDPOINT   = 'http://localhost:8000/api/camera/frame';
const FRAME_INTERVAL_MS = 200;  // Fetch frame every 200ms (~5 FPS) - smooth enough with good quality
// ─────────────────────────────────────────────────────────────────

export function useCamera() {
  const videoRef  = useRef(null);
  const imgRef    = useRef(null);  // For phone camera
  const streamRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;

    async function startLaptopCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480, facingMode: 'user' },
          audio: false,
        });
        if (!active) { stream.getTracks().forEach(t => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
            videoRef.current.play();
            setReady(true);
          };
        }
      } catch {
        setError('Camera access denied — please allow camera access and reload.');
      }
    }

    async function startPhoneCamera() {
      const img = imgRef.current || videoRef.current;
      if (!img) return;
      
      // Fetch frames from backend proxy (avoids CORS issues)
      async function fetchFrame() {
        if (!active) return;
        try {
          const resp = await fetch(PROXY_ENDPOINT);
          if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
          const blob = await resp.blob();
          const url = URL.createObjectURL(blob);
          
          // Update image source
          if (img.src && img.src.startsWith('blob:')) {
            URL.revokeObjectURL(img.src);
          }
          img.src = url;
          img.onload = () => {
            setReady(true);
          };
        } catch (err) {
          if (active) {
            setError(
              `Could not connect to phone camera at ${PHONE_IP}. ` +
              `Make sure IP Webcam is running and devices are on same WiFi.`
            );
          }
        }
        // Continue fetching frames
        if (active) setTimeout(fetchFrame, FRAME_INTERVAL_MS);
      }
      
      fetchFrame();
    }

    if (USE_PHONE_CAMERA) {
      startPhoneCamera();
    } else {
      startLaptopCamera();
    }

    return () => {
      active = false;
      if (USE_PHONE_CAMERA) {
        const img = imgRef.current || videoRef.current;
        if (img && img.src?.startsWith('blob:')) {
          URL.revokeObjectURL(img.src);
        }
      } else {
        streamRef.current?.getTracks().forEach(t => t.stop());
      }
    };
  }, []);

  const captureFrame = useCallback(() => {
    // For phone camera, use imgRef; for laptop, use videoRef
    const element = USE_PHONE_CAMERA ? (imgRef.current || videoRef.current) : videoRef.current;
    if (!element || !ready) {
      console.error('Camera not ready:', { element: !!element, ready });
      return null;
    }
    
    // Get dimensions
    let width, height;
    if (element.tagName === 'VIDEO') {
      width = element.videoWidth || 640;
      height = element.videoHeight || 480;
    } else {
      // IMG element - use natural dimensions
      width = element.naturalWidth || 640;
      height = element.naturalHeight || 480;
    }
    
    if (width === 0 || height === 0) {
      console.error('Media dimensions not ready:', width, height);
      return null;
    }
    
    const canvas = document.createElement('canvas');
    canvas.width  = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(element, 0, 0);
    
    // Check if canvas is empty
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const pixelData = imageData.data;
    let hasContent = false;
    for (let i = 0; i < pixelData.length; i += 4) {
      if (pixelData[i] > 0 || pixelData[i + 1] > 0 || pixelData[i + 2] > 0) {
        hasContent = true;
        break;
      }
    }
    if (!hasContent) {
      console.error('Captured frame is empty/black');
      return null;
    }
    return new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  }, [ready]);

  return { videoRef, imgRef, ready, error, captureFrame };
}
