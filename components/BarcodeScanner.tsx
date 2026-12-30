'use client';
import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats as F } from 'html5-qrcode';

export default function BarcodeScanner({onScan}:{onScan:(code:string)=>void}){
  const box=useRef<HTMLDivElement>(null), cb=useRef(onScan), cam=useRef<Html5Qrcode|null>(null);
  const [torch,setTorch]=useState<boolean|null>(null), [error,setError]=useState('');
  useEffect(()=>{cb.current=onScan});
  useEffect(()=>{
    const el=document.createElement('div'); el.id='scan-'+Math.random().toString(36).slice(2);
    box.current!.appendChild(el);
    const audio=new AudioContext();
    const s=new Html5Qrcode(el.id,{verbose:false,formatsToSupport:[F.EAN_13,F.EAN_8,F.UPC_A,F.UPC_E,F.QR_CODE]});
    let last='', seen=0, dead=false;
    const beep=()=>{const o=audio.createOscillator();o.connect(audio.destination);o.frequency.value=1200;o.start();o.stop(audio.currentTime+0.08);navigator.vibrate?.(60)};
    const started=s.start({facingMode:'environment'},{fps:10,qrbox:{width:260,height:150}},code=>{
      // el mismo código no se repite hasta salir de cuadro 1,5 s
      const now=Date.now(), dup=code===last&&now-seen<1500;
      last=code; seen=now;
      if(!dup&&!dead){beep();cb.current(code)}
    },undefined).then(()=>{
      cam.current=s;
      if(s.getRunningTrackCameraCapabilities().torchFeature().isSupported()) setTorch(false);
      s.applyVideoConstraints({advanced:[{focusMode:'continuous'} as MediaTrackConstraintSet]}).catch(()=>{});
    }).catch(()=>setError('No se pudo abrir la cámara. Revisá el permiso o escribí el código en el buscador.'));
    return ()=>{dead=true;started.then(()=>s.isScanning?s.stop():undefined).catch(()=>{}).finally(()=>{el.remove();audio.close()})};
  },[]);
  const toggle=async()=>{await cam.current!.getRunningTrackCameraCapabilities().torchFeature().apply(!torch);setTorch(!torch)};
  return <div>
    <div ref={box} className="max-h-60 overflow-hidden rounded-lg bg-black"/>
    {torch!==null&&<button onClick={toggle} className="mt-2 rounded border p-3">{torch?'Apagar':'Encender'} linterna</button>}
    <p role="alert">{error}</p>
  </div>;
}
