import React, { useRef, useState, useCallback, useEffect } from 'react';
import Webcam from 'react-webcam';
import { 
  Camera, 
  StopCircle, 
  Play, 
  Activity, 
  ShieldCheck, 
  Settings, 
  Eye, 
  SlidersHorizontal, 
  LayoutGrid,
  BarChart2,
  TerminalSquare,
  Box,
  Fingerprint
} from 'lucide-react';

function App() {
  const webcamRef = useRef(null);
  const [isDetecting, setIsDetecting] = useState(false);
  const [modelStatus, setModelStatus] = useState('Idle');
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
                    setLogs(prev => [...prev.slice(-9), { id: Date.now(), msg: `Detecting: ${detectedList}`, time: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit', second:'2-digit'}) }]);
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
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex font-inter selection:bg-indigo-500/30">
      
      {/* Sidebar */}
      <aside className="w-16 md:w-64 border-r border-zinc-800 bg-zinc-950/50 flex flex-col items-center md:items-start pt-6">
        <div className="flex items-center gap-3 px-4 md:px-6 w-full mb-8">
            <div className="w-8 h-8 shrink-0 rounded bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-600/20">
                <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <span className="hidden md:block font-semibold text-lg tracking-tight text-zinc-100">AegisGuard</span>
        </div>
        
        <nav className="flex-1 w-full px-2 md:px-3 space-y-1">
            <button className="w-full flex items-center gap-3 px-3 py-2.5 bg-zinc-900 border border-zinc-800 rounded-lg text-indigo-400 justify-center md:justify-start">
                <Box size={18} />
                <span className="hidden md:block text-sm font-medium">Dashboard</span>
            </button>
            <button className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-zinc-900 rounded-lg text-zinc-400 hover:text-zinc-200 transition-colors justify-center md:justify-start">
                <Fingerprint size={18} />
                <span className="hidden md:block text-sm font-medium">Identities</span>
            </button>
            <button className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-zinc-900 rounded-lg text-zinc-400 hover:text-zinc-200 transition-colors justify-center md:justify-start">
                <TerminalSquare size={18} />
                <span className="hidden md:block text-sm font-medium">System Logs</span>
            </button>
        </nav>
        
        <div className="p-4 w-full border-t border-zinc-800 mt-auto">
            <div className="flex items-center gap-2 justify-center md:justify-start">
                <div className={`w-2 h-2 rounded-full ${isDetecting ? 'bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.8)] animate-pulse' : 'bg-zinc-600'}`}></div>
                <span className="hidden md:block text-xs font-semibold text-zinc-500 uppercase tracking-wider">Engine: {modelStatus}</span>
            </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col lg:flex-row h-screen overflow-hidden">
        
        {/* Center Canvas */}
        <div className="flex-1 p-6 md:p-8 flex flex-col gap-6 overflow-y-auto">
            
            <header className="flex justify-between items-end mb-2">
                <div>
                    <h2 className="text-2xl font-semibold text-zinc-100 tracking-tight">Object Tracking</h2>
                    <p className="text-sm text-zinc-400 mt-1">Real-time surveillance & computer vision filters.</p>
                </div>
            </header>

            {/* Video Feed Component */}
            <div className={`relative bg-zinc-900 border ${isDetecting && activeObjects.size > 0 ? 'border-indigo-500/50 shadow-lg shadow-indigo-500/10' : 'border-zinc-800'} rounded-2xl overflow-hidden aspect-video flex items-center justify-center transition-colors duration-500`}>
                
                <Webcam
                  ref={webcamRef}
                  audio={false}
                  className={`w-full h-full object-cover transition-opacity duration-300 ${!isDetecting ? 'opacity-20' : 'opacity-100 mix-blend-screen'}`}
                  screenshotFormat="image/jpeg"
                  videoConstraints={{ facingMode: "user" }}
                />

                {isDetecting && processedFrame && (
                    <img 
                       src={processedFrame} 
                       alt="AI Detections" 
                       className="absolute inset-0 w-full h-full object-cover z-10 pointer-events-none" 
                    />
                )}

                {!isDetecting && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-zinc-500 z-30">
                    <Camera size={40} strokeWidth={1.5} className="mb-4 text-zinc-600" />
                    <h3 className="text-sm font-medium text-zinc-300">Camera Feed Paused</h3>
                    <p className="text-xs text-zinc-500 mt-1 max-w-xs text-center">Activate the system to begin continuous frame processing.</p>
                  </div>
                )}

                {/* HUD */}
                {isDetecting && (
                  <div className="absolute top-4 right-4 z-20 flex gap-2">
                     <span className="bg-zinc-950/80 backdrop-blur text-indigo-400 border border-zinc-800 px-3 py-1 rounded-md text-[11px] font-mono tracking-widest font-semibold">
                         {metrics.fps} FPS
                     </span>
                  </div>
                )}
            </div>

            {/* Main Control Panel */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-5 flex flex-col gap-4">
                    <div className="flex justify-between items-center text-sm">
                        <span className="font-medium text-zinc-300">Detection Feed</span>
                        <span className={`text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${isDetecting ? 'bg-indigo-500/10 text-indigo-400' : 'bg-zinc-800 text-zinc-500'}`}>{modelStatus}</span>
                    </div>
                    <button
                        onClick={toggleDetection}
                        className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${
                          isDetecting 
                          ? 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700 border border-zinc-700' 
                          : 'bg-zinc-100 text-zinc-950 hover:bg-white'
                        }`}
                      >
                        {isDetecting ? <StopCircle size={16} /> : <Play size={16} />}
                        {isDetecting ? 'Pause System' : 'Activate System'}
                    </button>
                </div>

                <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-5 flex items-center justify-center">
                    <div className="w-full flex justify-between px-4">
                         <div className="flex flex-col gap-1 items-center">
                             <span className="text-xs text-zinc-500 font-medium">Ping Latency</span>
                             <span className="text-xl font-mono text-zinc-100">{metrics.latency} <span className="text-xs text-zinc-500 font-sans">ms</span></span>
                         </div>
                         <div className="w-px h-10 bg-zinc-800"></div>
                         <div className="flex flex-col gap-1 items-center">
                             <span className="text-xs text-zinc-500 font-medium">AI Inference</span>
                             <span className="text-xl font-mono text-indigo-400">{metrics.aiLatency} <span className="text-xs text-indigo-400/50 font-sans">ms</span></span>
                         </div>
                    </div>
                </div>
            </div>

        </div>

        {/* Right Configuration Panel */}
        <div className="w-full lg:w-80 border-l border-zinc-800 bg-zinc-950 flex flex-col p-6 overflow-y-auto">
            <h3 className="text-sm font-semibold text-zinc-100 mb-6 flex items-center gap-2">
                <Settings size={16} className="text-zinc-400"/> Settings
            </h3>
            
            <div className="space-y-6">
                
                {/* Confidence */}
                <div className="space-y-3">
                   <div className="flex justify-between text-xs font-medium text-zinc-400">
                       <label>Confidence Threshold</label>
                       <span className="text-zinc-200 bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-800">{Math.round(confidence * 100)}%</span>
                   </div>
                   <input 
                       type="range" 
                       min="10" max="95" step="5" 
                       value={confidence * 100} 
                       onChange={(e) => setConfidence(e.target.value / 100)}
                       className="w-full accent-indigo-500 bg-zinc-800 rounded-full h-1 outline-none appearance-none cursor-pointer"
                   />
                </div>

                {/* Filter Mode */}
                <div className="space-y-3">
                     <label className="text-xs font-medium text-zinc-400 block">CV Filter Mode</label>
                     <select 
                         value={cvMode}
                         onChange={(e) => setCvMode(e.target.value)}
                         className="w-full bg-zinc-900 text-zinc-200 border border-zinc-800 rounded-lg px-3 py-2.5 outline-none text-sm focus:border-indigo-500 transition-colors"
                     >
                         <option value="standard">Standard Detection</option>
                         <option value="tracking">ID Tracking</option>
                         <option value="blur_bg">Background Blur</option>
                         <option value="edges">Canny Edges</option>
                     </select>
                </div>
            </div>

            <div className="w-full h-px bg-zinc-800 my-8"></div>

            <h3 className="text-sm font-semibold text-zinc-100 mb-4 flex items-center justify-between">
                Live Targets
                <span className="bg-zinc-900 border border-zinc-800 text-zinc-300 text-[10px] uppercase font-bold py-0.5 px-2 rounded">
                    {activeObjects.size} Total
                </span>
            </h3>

            <div className="flex flex-wrap gap-2 mb-8">
                 {activeObjects.size === 0 ? (
                     <div className="w-full p-4 border border-dashed border-zinc-800 rounded-lg text-center text-xs text-zinc-500">
                         No entities tracked
                     </div>
                 ) : (
                     Array.from(activeObjects).map((obj, i) => (
                         <span key={i} className="bg-zinc-900 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs capitalize flex items-center gap-1.5">
                             <div className="w-1.5 h-1.5 rounded-full bg-indigo-500"></div>
                             {obj}
                         </span>
                     ))
                 )}
            </div>

            <h3 className="text-sm font-semibold text-zinc-100 mb-4 flex items-center gap-2">
                <TerminalSquare size={16} className="text-zinc-400"/> Event Stream
            </h3>

            <div className="flex-1 bg-zinc-900/50 border border-zinc-800 rounded-xl p-4 overflow-y-auto font-mono text-[10px] md:text-xs">
                {logs.length === 0 ? (
                     <div className="text-zinc-600">Waiting for events...</div>
                 ) : (
                     <div className="flex flex-col gap-2">
                         {logs.map(log => (
                             <div key={log.id} className="text-zinc-400 flex flex-col border-l-2 border-indigo-500/30 pl-2">
                                <span className="text-zinc-600 text-[10px] leading-tight mb-0.5">[{log.time}]</span>
                                <span className="text-zinc-300 leading-tight">{log.msg}</span>
                             </div>
                         ))}
                     </div>
                 )}
            </div>

        </div>
      </main>
    </div>
  );
}

export default App;

