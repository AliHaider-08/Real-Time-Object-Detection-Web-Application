import React, { useRef, useState, useCallback, useEffect } from 'react';
import Webcam from 'react-webcam';
import { Camera, StopCircle, RefreshCw, Activity, ShieldAlert, CheckCircle, Database, Settings2 } from 'lucide-react';

function App() {
  const webcamRef = useRef(null);
  const [isDetecting, setIsDetecting] = useState(false);
  const [modelStatus, setModelStatus] = useState('Standby');
  const [logs, setLogs] = useState([]);
  
  const [processedFrame, setProcessedFrame] = useState(null);
  const [confidence, setConfidence] = useState(0.25);
  const [cvMode, setCvMode] = useState('standard');
  const [metrics, setMetrics] = useState({ fps: 0, latency: 0, aiLatency: 0 });
  const [activeObjects, setActiveObjects] = useState(new Set());

  // Effect to handle real-time frame capturing and sending to YOLO backend
  useEffect(() => {
    let interval;
    let framesProcessed = 0;
    let fpsInterval;

    if (isDetecting) {
      setModelStatus('Active');
      
      // Calculate FPS
      fpsInterval = setInterval(() => {
        setMetrics(prev => ({ ...prev, fps: framesProcessed }));
        framesProcessed = 0;
      }, 1000);

      // Frame capturing loop
      interval = setInterval(async () => {
        if (webcamRef.current) {
          const imageSrc = webcamRef.current.getScreenshot();
          if (imageSrc) {
            try {
              const res = await fetch('http://localhost:5000/api/detect', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ image: imageSrc, confidence, cv_mode: cvMode })
              });
              
              if (res.ok) {
                framesProcessed++;
                const data = await res.json();
                
                if (data.processed_image) {
                  setProcessedFrame(data.processed_image);
                }
                
                setMetrics(prev => ({ ...prev, latency: data.total_latency, aiLatency: data.inference_ms }));

                if (data.detections && data.detections.length > 0) {
                    const currentSet = new Set(data.detections.map(d => d.class));
                    setActiveObjects(currentSet);

                    const detectedList = data.detections.map(d => `${d.class} (${d.confidence})`).join(', ');
                    setLogs(prev => [...prev.slice(-14), { id: Date.now(), msg: `Detected: ${detectedList}`, time: new Date().toLocaleTimeString() }]);
                } else {
                    setActiveObjects(new Set());
                }
              }
            } catch (err) {
               console.error("Failed to fetch detection:", err);
            }
          }
        }
      }, 300); // Running closer to 3-4 FPS

    } else {
      setModelStatus('Standby');
      setProcessedFrame(null);
      setActiveObjects(new Set());
      setMetrics({ fps: 0, latency: 0, aiLatency: 0 });
    }
    
    return () => {
        clearInterval(interval);
        clearInterval(fpsInterval);
    };
  }, [isDetecting, confidence, cvMode]);

  const toggleDetection = useCallback(() => {
    setIsDetecting(!isDetecting);
  }, [isDetecting]);

  return (
    <div className="min-h-screen bg-slate-950 p-6 flex flex-col items-center font-sans">
      
      <header className="mb-6 text-center space-y-2 max-w-2xl w-full">
        <h1 className="text-4xl md:text-5xl font-extrabold bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent tracking-tight">
          Enterprise Object Detection
        </h1>
        <p className="text-slate-400 font-medium">Powered by React, Node.js & YOLOv8</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 w-full max-w-[90rem]">
        
        {/* Main Feed */}
        <div className="lg:col-span-3 flex flex-col gap-6">
          <div className={`relative rounded-xl overflow-hidden bg-slate-900 border ${activeObjects.size > 0 ? 'border-amber-500/50 shadow-[0_0_40px_rgba(245,158,11,0.15)]' : 'border-slate-800'} shadow-2xl flex-1 aspect-video flex items-center justify-center transition-all duration-300`}>
            
            {/* Glowing borders when active */}
            {isDetecting && (
              <div className="absolute inset-0 border-2 border-emerald-500/30 rounded-xl pointer-events-none z-20"></div>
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
              <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md flex flex-col items-center justify-center text-slate-300 z-30">
                <Camera size={56} className="mb-4 text-slate-600" />
                <p className="text-xl font-bold tracking-wide">Surveillance Paused</p>
                <p className="text-sm text-slate-500 mt-2">Initialize engine to capture stream</p>
              </div>
            )}

          </div>

          {/* Control Bar */}
          <div className="flex flex-col md:flex-row gap-6 items-center justify-between w-full bg-slate-900 border border-slate-800 p-4 rounded-2xl">
            
            <button
              onClick={toggleDetection}
              className={`flex items-center gap-2 px-8 py-3 rounded-xl font-bold text-lg shadow-lg transition-all duration-300 ${
                isDetecting 
                ? 'bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 border border-rose-500/30' 
                : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 shadow-emerald-500/20 hover:shadow-emerald-500/40'
              }`}
            >
              {isDetecting ? <StopCircle /> : <Activity />}
              {isDetecting ? 'Halt Engine' : 'Start Feed'}
            </button>

            <div className="flex-1 max-w-md w-full px-4 flex flex-col gap-4">
                <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-400 mb-2">
                        <span className="flex items-center gap-1"><Settings2 size={14} /> Confidence</span>
                        <span className="text-emerald-400">{Math.round(confidence * 100)}%</span>
                    </div>
                    <input 
                        type="range" 
                        min="10" 
                        max="95" 
                        step="5" 
                        value={confidence * 100} 
                        onChange={(e) => setConfidence(e.target.value / 100)}
                        className="w-full accent-emerald-500 bg-slate-800 rounded-full h-1.5 cursor-pointer"
                    />
                </div>
                
                <div className="flex justify-between items-center text-xs font-semibold text-slate-400">
                    <span className="flex items-center gap-1">CV Filter</span>
                    <select 
                        value={cvMode}
                        onChange={(e) => setCvMode(e.target.value)}
                        className="bg-slate-800 text-emerald-400 border border-slate-700 rounded-md px-2 py-1 outline-none text-xs w-32"
                    >
                        <option value="standard">Standard Detection</option>
                        <option value="tracking">ID Tracking</option>
                        <option value="blur_bg">Background Blur</option>
                        <option value="edges">Edge Map Overlay</option>
                    </select>
                </div>
            </div>

            <div className="flex gap-6 px-4">
                <div className="flex flex-col items-end">
                    <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">Network Latency</span>
                    <span className="text-2xl font-mono text-cyan-400">{metrics.latency}<span className="text-sm text-slate-500">ms</span></span>
                </div>
                <div className="flex flex-col items-end">
                    <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">Stream FPS</span>
                    <span className="text-2xl font-mono text-emerald-400">{metrics.fps}</span>
                </div>
            </div>

          </div>
        </div>

        {/* Sidebar */}
        <div className="flex flex-col gap-6">
          
          {/* Status Panel */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl relative overflow-hidden">
             <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-cyan-500 to-indigo-500"></div>
             <h3 className="text-lg font-bold mb-5 flex items-center gap-2 text-white">
                <ShieldAlert className="text-cyan-400" size={20} /> System Diagnostics
             </h3>
             
             <div className="space-y-3">
                <div className="flex justify-between items-center bg-slate-950 px-3 py-2 rounded-lg border border-slate-800">
                    <span className="text-slate-400 flex items-center gap-2 text-sm"><RefreshCw size={14}/> Node API</span>
                    <span className="flex items-center gap-1 text-emerald-400 text-xs font-bold uppercase"><CheckCircle size={12}/> Online</span>
                </div>
                <div className="flex justify-between items-center bg-slate-950 px-3 py-2 rounded-lg border border-slate-800">
                    <span className="text-slate-400 flex items-center gap-2 text-sm"><Database size={14}/> Database</span>
                    <span className="flex items-center gap-1 text-emerald-400 text-xs font-bold uppercase"><CheckCircle size={12}/> Linked</span>
                </div>
                <div className="flex justify-between items-center bg-slate-950 px-3 py-2 rounded-lg border border-slate-800">
                    <span className="text-slate-400 flex items-center gap-2 text-sm"><Activity size={14}/> YOLO Engine</span>
                    <div className="text-right">
                        <span className={`text-xs font-bold uppercase ${isDetecting ? 'text-amber-400 animate-pulse' : 'text-slate-500'}`}>
                            {modelStatus}
                        </span>
                        {isDetecting && <div className="text-[10px] text-slate-500 mt-0.5">Iter: {metrics.aiLatency}ms</div>}
                    </div>
                </div>
             </div>
          </div>

          {/* Active Entities */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
             <h3 className="text-lg font-bold mb-4 text-white flex justify-between items-center">
                 Live Entities
                 <span className="bg-slate-800 text-cyan-400 text-xs py-1 px-2 rounded-md">{activeObjects.size}</span>
             </h3>
             <div className="flex flex-wrap gap-2">
                 {activeObjects.size === 0 ? (
                     <span className="text-slate-600 text-sm">No objects in frame</span>
                 ) : (
                     Array.from(activeObjects).map((obj, i) => (
                         <span key={i} className="bg-amber-500/10 text-amber-500 border border-amber-500/20 px-3 py-1 rounded-lg text-sm font-semibold capitalize tracking-wide">
                             {obj}
                         </span>
                     ))
                 )}
             </div>
          </div>

          {/* Audit Logs */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex-1 flex flex-col min-h-[300px]">
            <h3 className="text-lg font-bold mb-4 text-white">Event Stream</h3>
            <div className="bg-slate-950 flex-1 rounded-xl p-4 font-mono text-[11px] border border-slate-800/50 flex flex-col gap-2 overflow-y-auto">
                {logs.length === 0 ? (
                    <span className="text-slate-600 m-auto text-sm">Awaiting triggers...</span>
                ) : (
                    logs.map(log => (
                        <div key={log.id} className="flex flex-col border-l-2 border-slate-700 hover:border-emerald-500 transition-colors pl-3 py-1 bg-gradient-to-r from-slate-900 to-transparent">
                           <span className="text-[10px] text-slate-500 font-semibold">{log.time}</span>
                           <span className="text-emerald-400 mt-0.5">{log.msg}</span>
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
