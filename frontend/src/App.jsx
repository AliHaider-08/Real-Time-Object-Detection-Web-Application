import React, { useRef, useState, useCallback, useEffect } from 'react';
import Webcam from 'react-webcam';
import { Camera, StopCircle, RefreshCw, Activity, ShieldAlert, CheckCircle, Database } from 'lucide-react';

function App() {
  const webcamRef = useRef(null);
  const [isDetecting, setIsDetecting] = useState(false);
  const [modelStatus, setModelStatus] = useState('Standby');
  const [logs, setLogs] = useState([]);
  
  const [processedFrame, setProcessedFrame] = useState(null);

  // Effect to handle real-time frame capturing and sending to YOLO backend
  useEffect(() => {
    let interval;
    if (isDetecting) {
      setModelStatus('Active');
      
      interval = setInterval(async () => {
        if (webcamRef.current) {
          const imageSrc = webcamRef.current.getScreenshot();
          if (imageSrc) {
            try {
              const res = await fetch('http://localhost:5000/api/detect', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ image: imageSrc })
              });
              
              if (res.ok) {
                const data = await res.json();
                if (data.processed_image) {
                  setProcessedFrame(data.processed_image);
                }
                if (data.detections && data.detections.length > 0) {
                    const detectedList = data.detections.map(d => `${d.class} (${d.confidence})`).join(', ');
                    setLogs(prev => [...prev.slice(-14), { id: Date.now(), msg: `Detected: ${detectedList}`, time: new Date().toLocaleTimeString() }]);
                }
              }
            } catch (err) {
               console.error("Failed to fetch detection:", err);
            }
          }
        }
      }, 500); // 2 FPS for stability, can be decreased for faster processing

    } else {
      setModelStatus('Standby');
      setProcessedFrame(null);
    }
    
    return () => clearInterval(interval);
  }, [isDetecting]);

  const toggleDetection = useCallback(() => {
    setIsDetecting(!isDetecting);
  }, [isDetecting]);

  return (
    <div className="min-h-screen bg-slate-950 p-6 flex flex-col items-center">
      
      <header className="mb-8 text-center space-y-4 max-w-2xl w-full">
        <h1 className="text-4xl md:text-5xl font-extrabold bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent transform hover:scale-105 transition-transform">
          Real-Time Object Detection
        </h1>
        <p className="text-slate-400 font-medium">MERN Stack | YOLOv8 AI Model Integrated</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 w-full max-w-6xl">
        
        {/* Main Feed */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          <div className="relative rounded-2xl overflow-hidden bg-slate-900 border border-slate-800 shadow-2xl flex-1 aspect-video flex items-center justify-center group">
            
            {/* Glowing borders */}
            {isDetecting && (
              <div className="absolute inset-0 border-2 border-emerald-500/50 rounded-2xl shadow-[0_0_30px_rgba(16,185,129,0.3)] pointer-events-none"></div>
            )}
            
            <Webcam
              ref={webcamRef}
              audio={false}
              className="w-full h-full object-cover"
              screenshotFormat="image/jpeg"
              videoConstraints={{ facingMode: "user" }}
            />

            {/* Overlay Processed Image from YOLO */}
            {isDetecting && processedFrame && (
                <img 
                   src={processedFrame} 
                   alt="YOLO Detections" 
                   className="absolute inset-0 w-full h-full object-cover z-10 pointer-events-none" 
                />
            )}

            {!isDetecting && (
              <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm flex flex-col items-center justify-center text-slate-300">
                <Camera size={48} className="mb-4 text-slate-500" />
                <p className="text-lg font-semibold tracking-wide">Camera Feed Paused</p>
              </div>
            )}

          </div>

          <div className="flex gap-4 items-center justify-center w-full">
            <button
              onClick={toggleDetection}
              className={`flex items-center gap-2 px-8 py-3 rounded-full font-bold text-lg shadow-lg transition-all duration-300 ${
                isDetecting 
                ? 'bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 border border-rose-500/50' 
                : 'bg-emerald-500 text-white hover:bg-emerald-400 shadow-emerald-500/25 hover:shadow-emerald-500/40'
              }`}
            >
              {isDetecting ? <StopCircle /> : <Activity />}
              {isDetecting ? 'Stop Detection' : 'Start Detection'}
            </button>
          </div>
        </div>

        {/* Sidebar */}
        <div className="flex flex-col gap-6">
          
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl relative overflow-hidden">
             <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-cyan-500 to-blue-500"></div>
             <h3 className="text-xl font-bold mb-6 flex items-center gap-2 text-white">
                <ShieldAlert className="text-cyan-400" /> System Status
             </h3>
             
             <div className="space-y-4">
                <div className="flex justify-between items-center p-3 bg-slate-800/50 rounded-lg">
                    <span className="text-slate-400 flex items-center gap-2"><RefreshCw size={16}/> Backend API</span>
                    <span className="flex items-center gap-1 text-emerald-400 text-sm font-bold"><CheckCircle size={14}/> Connected</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-slate-800/50 rounded-lg">
                    <span className="text-slate-400 flex items-center gap-2"><Database size={16}/> MongoDB Atlas</span>
                    <span className="flex items-center gap-1 text-emerald-400 text-sm font-bold"><CheckCircle size={14}/> Connected</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-slate-800/50 rounded-lg">
                    <span className="text-slate-400 flex items-center gap-2"><Activity size={16}/> AI Engine</span>
                    <span className={`text-sm font-bold ${isDetecting ? 'text-amber-400 animate-pulse' : 'text-slate-500'}`}>
                        {modelStatus}
                    </span>
                </div>
             </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex-1 flex flex-col">
            <h3 className="text-xl font-bold mb-4 text-white">Detection Logs</h3>
            <div className="bg-slate-950 flex-1 rounded-xl p-4 font-mono text-sm border border-slate-800/50 flex flex-col gap-2 overflow-y-auto">
                {logs.length === 0 ? (
                    <span className="text-slate-600 m-auto">Awaiting detections...</span>
                ) : (
                    logs.map(log => (
                        <div key={log.id} className="flex flex-col border-l-2 border-emerald-500 pl-3 py-1 bg-emerald-500/5 rounded-r">
                           <span className="text-xs text-slate-500">{log.time}</span>
                           <span className="text-emerald-400">{log.msg}</span>
                        </div>
                    ))
                )}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}

export default App;
