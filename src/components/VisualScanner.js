'use client';

import React, { useRef, useEffect, useState } from 'react';
import { getRGBVector, findMatches } from '../utils/imageMatcher';

export default function VisualScanner({ products, onProductDetected, onLowConfidenceDetected, isScanningPaused }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [hasCamera, setHasCamera] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [statusText, setStatusText] = useState('Menginisialisasi Kamera...');
  const [activeScan, setActiveScan] = useState(false);

  // 1. Setup Camera (Hanya dipanggil sekali saat komponen terpasang)
  useEffect(() => {
    let activeStream = null;

    async function setupCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { 
            width: { ideal: 640 }, 
            height: { ideal: 480 },
            facingMode: 'environment' 
          },
          audio: false
        });
        
        activeStream = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setHasCamera(true);
          setStatusText('Kamera Aktif - Letakkan produk di nampan deteksi');
        }
      } catch (err) {
        console.error('Error accessing camera:', err);
        setCameraError('Gagal mengakses kamera. Pastikan izin kamera telah diberikan.');
        setStatusText('Kamera error / tidak diizinkan');
      }
    }

    setupCamera();

    return () => {
      if (activeStream) {
        activeStream.getTracks().forEach(track => track.stop());
      }
    };
  }, []); // Run once on mount

  // 2. Loop Pemindaian (Hanya berjalan ketika kamera aktif dan tidak dijeda)
  useEffect(() => {
    if (!hasCamera) return;

    let scanInterval = null;

    // Start scanning interval (every 800ms to stay well under the 1.2s requirement)
    scanInterval = setInterval(() => {
      if (isScanningPaused || !videoRef.current || videoRef.current.readyState !== 4) {
        return;
      }

      // Visual scan pulse indicator
      setActiveScan(true);
      setTimeout(() => setActiveScan(false), 200);

      const vector = getRGBVector(videoRef.current);
      if (!vector) return;

      const matches = findMatches(vector, products);

      if (matches.length > 0) {
        const bestMatch = matches[0];
        
        if (bestMatch.confidence >= 85) {
          // High confidence match -> auto add to cart
          onProductDetected(bestMatch.product, bestMatch.confidence);
          setStatusText(`Terdeteksi: ${bestMatch.product.name} (${bestMatch.confidence}%)`);
        } else if (bestMatch.confidence >= 50) {
          // Low confidence match (50% - 84%) -> show alternatives for manual override
          const alternatives = matches.slice(0, 3).map(m => ({
            product: m.product,
            confidence: m.confidence
          }));
          onLowConfidenceDetected(alternatives);
          setStatusText(`Perlu Konfirmasi: Kemiripan Rendah (${bestMatch.confidence}%)`);
        } else {
          // Below 50% -> consider as unrecognized background
          onLowConfidenceDetected([]);
          setStatusText('Mencari produk... (Letakkan produk lebih dekat)');
        }
      } else {
        onLowConfidenceDetected([]);
        setStatusText('Menunggu objek di nampan deteksi...');
      }
    }, 800);

    return () => {
      if (scanInterval) {
        clearInterval(scanInterval);
      }
    };
  }, [products, onProductDetected, onLowConfidenceDetected, isScanningPaused, hasCamera]);

  return (
    <div className="scanner-container">
      <div className="video-wrapper">
        {cameraError ? (
          <div className="camera-error">
            <svg width="48" height="48" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
            </svg>
            <p>{cameraError}</p>
          </div>
        ) : (
          <>
            <video 
              ref={videoRef} 
              autoPlay 
              playsInline 
              muted 
              className="webcam-feed"
            />
            {/* Holographic scanner target and scanner line */}
            <div className={`scan-overlay ${activeScan ? 'scan-active' : ''}`}>
              <div className="scan-box">
                <div className="corner top-left"></div>
                <div className="corner top-right"></div>
                <div className="corner bottom-left"></div>
                <div className="corner bottom-right"></div>
                <div className="scan-line"></div>
              </div>
            </div>
            <div className="scanner-tag">AI SCANNER ACTIVE</div>
          </>
        )}
      </div>
      <div className="scanner-status">
        <span className={`status-indicator ${hasCamera ? 'active' : 'loading'}`}></span>
        <span className="status-message">{statusText}</span>
      </div>

      <style jsx>{`
        .scanner-container {
          background: rgba(255, 255, 255, 0.05);
          backdrop-filter: blur(12px);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 20px;
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 12px;
          box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.37);
          overflow: hidden;
          position: relative;
        }

        .video-wrapper {
          position: relative;
          width: 100%;
          aspect-ratio: 4/3;
          border-radius: 14px;
          overflow: hidden;
          background: #111;
          border: 1px solid rgba(255, 255, 255, 0.05);
        }

        .webcam-feed {
          width: 100%;
          height: 100%;
          object-fit: cover;
          transform: scaleX(-1); /* Mirror view for natural interaction */
        }

        .camera-error {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          height: 100%;
          color: #ef4444;
          text-align: center;
          padding: 24px;
          gap: 12px;
        }

        .scan-overlay {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          pointer-events: none;
          transition: all 0.3s ease;
        }

        .scan-box {
          width: 70%;
          height: 70%;
          border: 2px dashed rgba(59, 130, 246, 0.4);
          position: relative;
          transition: all 0.3s ease;
        }

        .scan-active .scan-box {
          border-color: #10b981;
          box-shadow: 0 0 15px rgba(16, 185, 129, 0.4);
        }

        .corner {
          position: absolute;
          width: 20px;
          height: 20px;
          border: 4px solid #3b82f6;
          transition: border-color 0.3s ease;
        }

        .scan-active .corner {
          border-color: #10b981;
        }

        .top-left { top: -2px; left: -2px; border-right: none; border-bottom: none; }
        .top-right { top: -2px; right: -2px; border-left: none; border-bottom: none; }
        .bottom-left { bottom: -2px; left: -2px; border-right: none; border-top: none; }
        .bottom-right { bottom: -2px; right: -2px; border-left: none; border-top: none; }

        .scan-line {
          position: absolute;
          width: 100%;
          height: 4px;
          background: linear-gradient(to right, transparent, #3b82f6, transparent);
          top: 0;
          animation: scan 2s linear infinite;
          opacity: 0.8;
          box-shadow: 0 0 10px #3b82f6;
        }

        .scan-active .scan-line {
          background: linear-gradient(to right, transparent, #10b981, transparent);
          box-shadow: 0 0 10px #10b981;
        }

        @keyframes scan {
          0% { top: 0%; }
          50% { top: 100%; }
          100% { top: 0%; }
        }

        .scanner-tag {
          position: absolute;
          top: 12px;
          right: 12px;
          background: rgba(59, 130, 246, 0.2);
          border: 1px solid rgba(59, 130, 246, 0.5);
          color: #60a5fa;
          font-size: 10px;
          font-weight: 700;
          padding: 4px 8px;
          border-radius: 4px;
          letter-spacing: 1px;
          backdrop-filter: blur(4px);
        }

        .scanner-status {
          display: flex;
          align-items: center;
          gap: 10px;
          background: rgba(0, 0, 0, 0.2);
          padding: 8px 12px;
          border-radius: 8px;
          border: 1px solid rgba(255, 255, 255, 0.05);
        }

        .status-indicator {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          display: inline-block;
        }

        .status-indicator.active {
          background: #10b981;
          box-shadow: 0 0 8px #10b981;
          animation: pulse 1.5s infinite;
        }

        .status-indicator.loading {
          background: #eab308;
          box-shadow: 0 0 8px #eab308;
        }

        @keyframes pulse {
          0% { opacity: 0.6; }
          50% { opacity: 1; }
          100% { opacity: 0.6; }
        }

        .status-message {
          color: #e2e8f0;
          font-size: 13px;
          font-weight: 500;
        }

        @media (max-width: 480px) {
          .scanner-container {
            padding: 10px;
            border-radius: 12px;
          }
          .status-message {
            font-size: 11px;
          }
        }
      `}</style>
    </div>
  );
}
