import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { FaCamera, FaCheckCircle, FaExclamationTriangle, FaStop } from 'react-icons/fa';
import { api } from '../api';

type Validation = {
  ok: boolean;
  passenger: string;
  seats: number;
  route: string;
  plate: string;
  toCollect: number;
  paidOnline: boolean;
};

type Result = { kind: 'ok'; data: Validation } | { kind: 'err'; text: string };

/** Scans (camera) or types the code of a passenger ticket and validates it at boarding. */
export default function TicketScanner() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frameRef = useRef(0);
  const busyRef = useRef(false);
  const [scanning, setScanning] = useState(false);
  const [code, setCode] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [cameraError, setCameraError] = useState('');

  const stopCamera = useCallback(() => {
    cancelAnimationFrame(frameRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setScanning(false);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  const validate = useCallback(async (token: string) => {
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      const data = await api<Validation>('/tickets/validate', { body: { token: token.trim() } });
      setResult({ kind: 'ok', data });
      setCode('');
    } catch (error) {
      setResult({ kind: 'err', text: error instanceof Error ? error.message : 'Validation impossible.' });
    } finally {
      busyRef.current = false;
    }
  }, []);

  async function startCamera() {
    setCameraError('');
    setResult(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setScanning(true);
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      await video.play();

      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d', { willReadFrequently: true });
      const tick = () => {
        if (!streamRef.current || !context) return;
        if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          context.drawImage(video, 0, 0, canvas.width, canvas.height);
          const image = context.getImageData(0, 0, canvas.width, canvas.height);
          const found = jsQR(image.data, image.width, image.height);
          if (found?.data) {
            stopCamera();
            void validate(found.data);
            return;
          }
        }
        frameRef.current = requestAnimationFrame(tick);
      };
      frameRef.current = requestAnimationFrame(tick);
    } catch {
      stopCamera();
      setCameraError('Caméra indisponible ou refusée. Saisissez le code du billet à la main.');
    }
  }

  return (
    <div>
      <div className="actions" style={{ marginTop: 0 }}>
        {scanning ? (
          <button className="btn danger" type="button" onClick={stopCamera}>
            <FaStop /> Arrêter la caméra
          </button>
        ) : (
          <button className="btn" type="button" onClick={startCamera}>
            <FaCamera /> Scanner un billet
          </button>
        )}
      </div>
      {cameraError && <p className="msg err">{cameraError}</p>}
      <video ref={videoRef} className="scanner-video" playsInline muted style={{ display: scanning ? 'block' : 'none' }} />

      <div className="form-grid" style={{ marginTop: 14 }}>
        <label className="field">Ou saisir le code du billet
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Référence du billet" />
        </label>
      </div>
      <div className="actions">
        <button className="btn ghost" type="button" disabled={code.trim().length < 8} onClick={() => void validate(code)}>
          Valider le billet
        </button>
      </div>

      {result?.kind === 'ok' && (
        <div className="scan-result ok">
          <FaCheckCircle /> <strong>Billet valide</strong>
          <p>{result.data.passenger} · {result.data.seats} place(s)</p>
          <p>{result.data.route} · {result.data.plate}</p>
          <p>
            {result.data.toCollect > 0
              ? `À encaisser : ${result.data.toCollect} TND (paiement à bord)`
              : result.data.paidOnline
                ? 'Déjà payé en ligne.'
                : 'Déjà réglé.'}
          </p>
        </div>
      )}
      {result?.kind === 'err' && (
        <div className="scan-result err">
          <FaExclamationTriangle /> <strong>Billet refusé</strong>
          <p>{result.text}</p>
        </div>
      )}
    </div>
  );
}