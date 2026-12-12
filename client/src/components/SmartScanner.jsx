import { useEffect, useRef, useState } from 'react';
import { BrowserQRCodeReader } from '@zxing/browser';
import { api } from '../services/api.js';
import './SmartScanner.css';

const wasteTypes = ['Plastic avoided', 'Recycling sorted', 'Food waste reduced', 'General waste'];
const materialOptions = ['plastic', 'paper', 'metal', 'glass', 'organic'];
const activityForMaterial = { plastic: 'Plastic avoided', paper: 'Recycling sorted', metal: 'Recycling sorted', glass: 'Recycling sorted', organic: 'Food waste reduced' };
const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];

function newSubmissionKey() {
  return globalThis.crypto?.randomUUID?.() || `scan-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function parseStation(value) {
  const text = String(value || '').trim().slice(0, 500);
  try {
    const data = JSON.parse(text);
    if (data && typeof data === 'object' && (data.type === 'ecotrack-station' || data.stationId || data.station)) {
      return { id: String(data.stationId || data.station || '').slice(0, 100), name: String(data.name || data.stationName || 'Campus sustainability station').slice(0, 120) };
    }
  } catch { /* Non-JSON QR data is shown as a station reference. */ }
  if (text.toLowerCase().startsWith('ecotrack://station/')) {
    try {
      const url = new URL(text);
      return { id: decodeURIComponent(url.pathname.split('/').filter(Boolean)[0] || '').slice(0, 100), name: (url.searchParams.get('name') || 'Campus sustainability station').slice(0, 120) };
    } catch { /* Fall through to the plain station reference. */ }
  }
  return { id: '', name: 'Scanned QR code', reference: text };
}

function cameraError(error) {
  if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') return 'Camera access was denied. Allow camera access in your browser settings and try again.';
  if (error?.name === 'NotFoundError' || error?.name === 'OverconstrainedError') return 'No compatible camera was found on this device.';
  if (error?.name === 'NotReadableError') return 'The camera is already in use by another app. Close it and try again.';
  return error?.message || 'The camera could not be started. Check your browser permissions and try again.';
}

function localDate() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export default function SmartScanner({ onSave, loading }) {
  const videoRef = useRef(null);
  const fileInputRef = useRef(null);
  const controlsRef = useRef(null);
  const [mode, setMode] = useState('qr');
  const [scanning, setScanning] = useState(false);
  const [cameraErrorText, setCameraErrorText] = useState('');
  const [qrError, setQrError] = useState('');
  const [station, setStation] = useState(null);
  const [qrSubmissionKey, setQrSubmissionKey] = useState('');
  const [wasteType, setWasteType] = useState(wasteTypes[1]);
  const [image, setImage] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [classification, setClassification] = useState(null);
  const [confirmedMaterial, setConfirmedMaterial] = useState('');
  const [imageSubmissionKey, setImageSubmissionKey] = useState('');
  const [classifying, setClassifying] = useState(false);
  const [imageError, setImageError] = useState('');
  const [quantity, setQuantity] = useState('');
  const [date, setDate] = useState(localDate);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState('');

  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const stopCamera = () => {
    controlsRef.current?.stop();
    controlsRef.current = null;
    setScanning(false);
  };

  useEffect(() => () => controlsRef.current?.stop(), []);

  const startCamera = async () => {
    setCameraErrorText(''); setQrError(''); setStation(null); setQrSubmissionKey(''); setSavedMessage('');
    if (!window.isSecureContext && window.location.hostname !== 'localhost') {
      setCameraErrorText('Camera access requires HTTPS. Open this page over a secure connection and try again.'); return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraErrorText('This browser does not support camera access. Try a current version of Chrome, Safari, or Firefox.'); return;
    }
    setScanning(true);
    try {
      const reader = new BrowserQRCodeReader();
      controlsRef.current = await reader.decodeFromConstraints(
        { audio: false, video: { facingMode: { ideal: 'environment' } } },
        videoRef.current,
        result => {
          if (!result) return;
          setStation(parseStation(result.getText())); setQrSubmissionKey(newSubmissionKey()); setQrError(''); stopCamera();
        }
      );
    } catch (error) {
      setCameraErrorText(cameraError(error)); setScanning(false);
    }
  };

  const chooseImage = event => {
    const file = event.target.files?.[0];
    setImageError(''); setSavedMessage(''); setClassification(null); setConfirmedMaterial(''); setImageSubmissionKey('');
    if (!file) { setImage(null); setPreviewUrl(''); return; }
    if (!imageTypes.includes(file.type)) { setImage(null); setPreviewUrl(''); setImageError('Choose a JPEG, PNG, or WebP image.'); return; }
    if (file.size > 5 * 1024 * 1024) { setImage(null); setPreviewUrl(''); setImageError('Choose an image that is 5 MB or smaller.'); return; }
    setImage(file); setPreviewUrl(URL.createObjectURL(file)); setImageSubmissionKey(newSubmissionKey());
  };

  const classifyImage = async () => {
    if (!image || classifying) return;
    setClassifying(true); setImageError(''); setClassification(null); setConfirmedMaterial(''); setSavedMessage('');
    try {
      const result = await api.postImage('/api/scanner/classify', image);
      setClassification(result);
      if (materialOptions.includes(result.category)) setConfirmedMaterial(result.category);
    } catch (error) { setImageError(error.message); }
    finally { setClassifying(false); }
  };

  const submit = async event => {
    event.preventDefault(); setQrError(''); setImageError(''); setSavedMessage('');
    const amount = Number(quantity);
    if (!Number.isFinite(amount) || amount <= 0) {
      (mode === 'qr' ? setQrError : setImageError)('Enter a waste amount greater than zero.'); return;
    }
    let selectedType;
    let submissionKey;
    let description;
    if (mode === 'qr') {
      if (!station || !qrSubmissionKey) { setQrError('Scan a station QR code before saving an activity.'); return; }
      selectedType = wasteType;
      submissionKey = qrSubmissionKey;
      const stationLabel = station.name || station.id || 'campus station';
      description = [`Waste activity confirmed by the student: ${wasteType}.`, `Station: ${stationLabel}${station.id ? ` (${station.id})` : ''}.`, station.reference ? `QR reference: ${station.reference}` : '', note.trim()].filter(Boolean).join(' ');
    } else {
      if (!classification) { setImageError('Classify the selected image before confirming the activity.'); return; }
      if (!materialOptions.includes(confirmedMaterial)) { setImageError('Confirm one of the five waste materials before saving.'); return; }
      if (!imageSubmissionKey) { setImageError('Select the image again before saving this activity.'); return; }
      selectedType = activityForMaterial[confirmedMaterial];
      submissionKey = imageSubmissionKey;
      const confidence = Number.isFinite(classification.confidence) ? ` Model confidence estimate: ${classification.confidence}%.` : '';
      description = [`Waste material confirmed by the student: ${confirmedMaterial}.`, `Vision prediction: ${classification.category}.`, confidence, classification.explanation, note.trim()].filter(Boolean).join(' ').slice(0, 160);
    }
    setSaving(true);
    try {
      const result = await onSave({ category: 'waste', type: selectedType, quantity: amount, unit: 'kg', date, description, submissionKey });
      setSavedMessage(result?.duplicate ? 'This scan was already submitted. No duplicate activity or reward was created.' : 'Activity saved to your history.');
      setQuantity(''); setNote('');
    } catch (error) {
      (mode === 'qr' ? setQrError : setImageError)(error.message);
    } finally { setSaving(false); }
  };

  const busy = saving || loading;
  return <><div className="page-heading"><div><div className="eyebrow">CAMPUS WASTE STATIONS</div><h1>Smart Scanner</h1><p>Scan a station QR code or use image recognition to identify waste.</p></div></div>
    <div className="scanner-mode-tabs" role="tablist" aria-label="Scanner mode"><button type="button" role="tab" aria-selected={mode === 'qr'} className={mode === 'qr' ? 'active' : ''} onClick={() => { stopCamera(); setMode('qr'); setSavedMessage(''); }}>QR station scan</button><button type="button" role="tab" aria-selected={mode === 'image'} className={mode === 'image' ? 'active' : ''} onClick={() => { stopCamera(); setMode('image'); setSavedMessage(''); }}>AI waste recognition</button></div>
    {mode === 'qr' ? <div className="scanner-layout"><section className="panel scanner-camera-card"><div className="panel-heading"><div><h2>Scan a station QR code</h2><p>Point your camera at the station label.</p></div><span className="soft-badge">QR only</span></div><div className="scanner-camera"><video ref={videoRef} muted playsInline autoPlay aria-label="Camera preview for QR scanning"/><div className="scanner-frame" aria-hidden="true"/></div><div className="scanner-controls">{scanning ? <button type="button" className="button outline" onClick={stopCamera}>Stop camera</button> : <button type="button" className="button primary" onClick={startCamera}>Start camera</button>}<span>{scanning ? 'Camera is active. Position the QR code inside the frame.' : 'Camera starts only after you select Start camera.'}</span></div>{cameraErrorText && <div className="form-error" role="alert">{cameraErrorText}</div>}</section>
      <section className="panel scanner-details"><div className="panel-heading"><div><h2>Confirm waste activity</h2><p>The QR code identifies the station. You identify the waste type.</p></div></div>
        {station ? <div className="station-result" role="status"><span className="scanner-check" aria-hidden="true">✓</span><div><strong>{station.name}</strong><small>{station.id ? `Station ID: ${station.id}` : station.reference ? `QR reference: ${station.reference}` : 'Station QR code scanned'}</small></div></div> : <div className="scanner-placeholder"><span aria-hidden="true">1</span><div><strong>Station not scanned yet</strong><small>Scan the QR code to add this activity to a campus station.</small></div></div>}
        <form onSubmit={submit}><label className="field-label" htmlFor="scanner-waste-type">Waste activity</label><select id="scanner-waste-type" value={wasteType} onChange={event => setWasteType(event.target.value)}>{wasteTypes.map(item => <option key={item}>{item}</option>)}</select><div className="field-row"><div><label className="field-label" htmlFor="scanner-quantity-qr">Amount (kg)</label><input id="scanner-quantity-qr" type="number" min="0.01" step="any" required value={quantity} onChange={event => setQuantity(event.target.value)} placeholder="e.g. 0.5"/></div><div><label className="field-label" htmlFor="scanner-date-qr">Date</label><input id="scanner-date-qr" type="date" max={localDate()} required value={date} onChange={event => setDate(event.target.value)}/></div></div><label className="field-label" htmlFor="scanner-note-qr">Note <span className="optional">OPTIONAL</span></label><textarea id="scanner-note-qr" rows="2" maxLength="140" value={note} onChange={event => setNote(event.target.value)} placeholder="Add a short note about this activity."/><button className="button primary full" disabled={!station || busy}>{saving ? 'Saving activity...' : 'Confirm and save activity'}</button>{qrError && <div className="form-error" role="alert">{qrError}</div>}{savedMessage && <div className="success-message" role="status">{savedMessage}</div>}</form>
      </section></div> : <div className="scanner-layout image-scanner-layout"><section className="panel scanner-camera-card"><div className="panel-heading"><div><h2>Choose a waste photo</h2><p>Take a picture or select an existing photo.</p></div><span className="soft-badge">AI vision</span></div><input ref={fileInputRef} className="scanner-file-input" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={chooseImage}/>{previewUrl ? <div className="image-preview"><img src={previewUrl} alt="Selected waste for recognition"/><button className="button outline" type="button" onClick={() => fileInputRef.current?.click()}>Choose another photo</button></div> : <button className="photo-picker" type="button" onClick={() => fileInputRef.current?.click()}><CameraIcon/><strong>Take or choose a photo</strong><span>JPEG, PNG, or WebP; maximum 5 MB</span></button>}<button className="button primary full classify-button" type="button" onClick={classifyImage} disabled={!image || classifying}>{classifying ? 'Analyzing image...' : 'Recognize waste material'}</button>{imageError && <div className="form-error" role="alert">{imageError}</div>}<p className="image-privacy">When configured, the selected image is sent to the Google Gemini API for classification. Avoid including faces or personal information.</p></section>
      <section className="panel scanner-details"><div className="panel-heading"><div><h2>Review and confirm</h2><p>AI suggests a material; you confirm it before saving.</p></div></div>
        {classification ? <div className="classification-result" role="status"><div className="classification-result-heading"><span className="classification-check" aria-hidden="true">{classification.category === 'uncertain' ? '?' : '✓'}</span><div><small>AI PREDICTION</small><strong>{classification.category === 'uncertain' ? 'Uncertain result' : classification.category[0].toUpperCase() + classification.category.slice(1)}</strong></div></div>{Number.isFinite(classification.confidence) && <p className="confidence-label">Model confidence estimate: <strong>{Math.round(classification.confidence)}%</strong> <span>(not calibrated)</span></p>}<p className="classification-explanation">{classification.explanation}</p></div> : <div className="scanner-placeholder"><span aria-hidden="true">1</span><div><strong>No prediction yet</strong><small>Choose an image and request AI recognition.</small></div></div>}
        <form onSubmit={submit}><label className="field-label" htmlFor="scanner-material">Confirm waste material</label><select id="scanner-material" value={confirmedMaterial} onChange={event => setConfirmedMaterial(event.target.value)} disabled={!classification}><option value="">Choose the material you observed</option>{materialOptions.map(material => <option key={material} value={material}>{material[0].toUpperCase() + material.slice(1)}</option>)}</select><p className="scanner-hint">The material type is mapped to the existing campus waste activity categories when saved.</p><div className="field-row"><div><label className="field-label" htmlFor="scanner-quantity-image">Amount (kg)</label><input id="scanner-quantity-image" type="number" min="0.01" step="any" required value={quantity} onChange={event => setQuantity(event.target.value)} placeholder="e.g. 0.5"/></div><div><label className="field-label" htmlFor="scanner-date-image">Date</label><input id="scanner-date-image" type="date" max={localDate()} required value={date} onChange={event => setDate(event.target.value)}/></div></div><label className="field-label" htmlFor="scanner-note-image">Note <span className="optional">OPTIONAL</span></label><textarea id="scanner-note-image" rows="2" maxLength="140" value={note} onChange={event => setNote(event.target.value)} placeholder="Add a short note about this activity."/><button className="button primary full" disabled={!classification || !confirmedMaterial || busy}>{saving ? 'Saving activity...' : 'Confirm and save activity'}</button>{savedMessage && <div className="success-message" role="status">{savedMessage}</div>}</form>
      </section></div>}
    {mode === 'qr' && <p className="scanner-privacy">Camera video is used in your browser to decode QR codes. The scanned station reference is saved with the activity.</p>}
  </>;
}

function CameraIcon() {
  return <svg aria-hidden="true" width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 4h-4l-2 3H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2-3Z"/><circle cx="12" cy="13" r="3.5"/></svg>;
}
