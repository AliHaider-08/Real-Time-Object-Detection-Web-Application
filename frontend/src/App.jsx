import React, { useRef, useState, useCallback, useEffect, useMemo } from 'react';
import Webcam from 'react-webcam';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Camera, 
  StopCircle, 
  Play, 
  Shield, 
  Settings2, 
  Activity, 
  Terminal, 
  Box,
  Cpu,
  Radar,
  Layers,
  ChevronRight,
  Maximize2,
  Info,
  Waves,
  Zap,
  Target
} from 'lucide-react';

const LOG_LIMIT = 20;

function App() {
  const webcamRef = useRef(null);
  const [isDetecting, setIsDetecting] = useState(false);
  const [modelStatus, setModelStatus] = useState('Standby');
  const [logs, setLogs] = useState([]);
  
  const [processedFrame, setProcessedFrame] = useState(null);
  const [confidence, setConfidence] = useState(0.35);
  const [cvMode, setCvMode] = useState('standard');
  const [metrics, setMetrics] = useState({ fps: 0, latency: 0, aiLatency: 0 });
  const [activeObjects, setActiveObjects] = useState(new Set());

  // Stats over time for the UI
  const [fpsHistory, setFpsHistory] = useState(Array(20).fill(0).map(() => Math.floor(Math.random() * 5)));

  // Effect to handle real-time frame capturing
  useEffect(() => {
    let interval;
    let framesProcessed = 0;
    let fpsInterval;

    if (isDetecting) {
      setModelStatus('Initializing');
      
      fpsInterval = setInterval(() => {
        setMetrics(prev => ({ ...prev, fps: framesProcessed }));
        setFpsHistory(prev => [...prev.slice(1), framesProcessed]);
        framesProcessed = 0;
      }, 1000);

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
                
                setMetrics(prev => ({ 
                  ...prev, 
                  latency: data.total_latency, 
                  aiLatency: data.inference_ms 
                }));

                if (data.detections) {
                    const currentSet = new Set(data.detections.map(d => d.class));
                    setActiveObjects(currentSet);
                    
                    if (data.detections.length > 0) {
                        const topObj = data.detections[0].class;
                        // Use a more dynamic log message
                        const statusLevel = data.detections[0].confidence > 0.8 ? 'CRITICAL' : 'DETECTED';
                        const msg = `[${statusLevel}] ${topObj.toUpperCase()} TARGET ACQUIRED AT ${Math.round(data.detections[0].confidence * 100)}%`;
                        setLogs(prev => [{ id: Date.now(), msg, type: 'info', time: new Date().toLocaleTimeString() }, ...prev.slice(0, LOG_LIMIT)]);
                    }
                }
                
                setModelStatus('Active');
              }
            } catch (err) {
               console.error("Link error:", err);
               setModelStatus('Critical Error');
            }
          }
        }
      }, 250);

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
    <div className="flex h-screen overflow-hidden font-inter">
      
      {/* Sidebar - Ultramodern Narrow Sidebar */}
      <aside className="w-20 md:w-64 glass-panel border-r border-white/5 flex flex-col z-50">
        <div className="p-6 mb-8 mt-2">
            <motion.div 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-center gap-3"
            >
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center shadow-lg shadow-indigo-500/20 ring-1 ring-white/10">
                    <Shield className="w-6 h-6 text-white" />
                </div>
                <div className="hidden md:block">
                    <h1 className="text-sm font-bold tracking-widest text-white uppercase italic leading-none">Aegis Vision</h1>
                    <p className="text-[9px] text-zinc-500 font-mono tracking-widest uppercase mt-1">System Kernel v4.2</p>
                </div>
            </motion.div>
        </div>
        
        <nav className="flex-1 px-4 space-y-1">
            <div className="text-[10px] uppercase tracking-[0.2em] text-zinc-600 font-bold mb-4 px-2 hidden md:block">Terminal Access</div>
            
            <NavItem icon={<Radar size={18} />} label="Oversight" active />
            <NavItem icon={<Target size={18} />} label="Track List" />
            <NavItem icon={<Activity size={18} />} label="Biometrics" />
            <NavItem icon={<Terminal size={18} />} label="System Flux" />
            <NavItem icon={<Layers size={18} />} label="Archive" />
        </nav>
        
        <div className="p-6 border-t border-white/5">
            <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="glass-panel p-4 rounded-xl space-y-3 hidden md:block"
            >
                <div className="flex justify-between items-center">
                    <span className="text-[9px] text-zinc-400 font-mono">CPU LOAD</span>
                    <span className="text-[9px] text-indigo-400 font-mono">24%</span>
                </div>
                <div className="w-full bg-zinc-800 h-1 rounded-full overflow-hidden">
                    <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: '24%' }}
                        className="bg-indigo-500 h-full shadow-[0_0_10px_rgba(99,102,241,0.5)]" 
                    />
                </div>
            </motion.div>
            <div className="flex items-center gap-3 mt-4 px-2">
                <div className={`w-2 h-2 rounded-full ${isDetecting ? 'bg-emerald-500 animate-pulse shadow-[0_0_10px_rgba(16,185,129,0.5)]' : 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.3)]'}`} />
                <span className="text-[10px] font-bold text-zinc-400 uppercase hidden md:block tracking-[0.2em]">{modelStatus}</span>
            </div>
        </div>
      </aside>

      {/* Main Command Center */}
      <main className="flex-1 flex flex-col bg-zinc-950 relative overflow-hidden">
        <div className="glow-mesh" />
        
        {/* Top Header */}
        <header className="h-16 border-b border-white/5 flex items-center justify-between px-8 bg-zinc-950/50 backdrop-blur-md z-40">
            <div className="flex items-center gap-6">
                <h2 className="text-sm font-outfit font-medium text-white tracking-[0.1em] uppercase">
                    Command Center <span className="text-zinc-700 font-light mx-2">/</span> <span className="text-indigo-400">Tactical Feed</span>
                </h2>
                <div className="h-4 w-px bg-white/10 hidden lg:block" />
                <div className="hidden lg:flex items-center gap-4 text-[10px] font-mono text-zinc-500">
                    <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500/50" />
                        SECURE_LINK: STABLE
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-indigo-500/50" />
                        CORE_AI: YOLOv8n
                    </div>
                </div>
            </div>
            
            <div className="flex items-center gap-4">
                <div className="flex items-center gap-2 text-zinc-400 bg-white/5 px-4 py-1.5 rounded-full border border-white/5">
                    <Zap size={14} className="text-indigo-500" />
                    <span className="text-[10px] font-mono font-bold">OPTIMIZED</span>
                </div>
                <div className="h-6 border-l border-white/5 mx-2" />
                <div className="flex items-center gap-3">
                    <div className="text-right hidden sm:block">
                        <p className="text-[10px] font-bold text-white uppercase tracking-wider">Operator_01</p>
                        <p className="text-[9px] text-zinc-500 font-mono">ID: AEGIS-77</p>
                    </div>
                    <div className="w-9 h-9 rounded-lg border border-white/10 bg-zinc-900 flex items-center justify-center overflow-hidden">
                        <div className="w-full h-full bg-gradient-to-tr from-indigo-500/20 to-purple-500/20" />
                    </div>
                </div>
            </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 flex flex-col lg:flex-row p-6 gap-6 overflow-hidden">
            
            {/* Main Visualizer */}
            <div className="flex-[2] flex flex-col gap-6 overflow-hidden">
                
                {/* HUD Primary View */}
                <motion.div 
                    layout
                    className="flex-1 relative glass-card group overflow-hidden bg-zinc-900 shadow-3xl"
                >
                    <div className="absolute inset-0 z-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')]"></div>
                    
                    {/* Corner Borders (Futuristic Detail) */}
                    <div className="absolute top-0 left-0 w-12 h-12 border-t border-l border-indigo-500/40 rounded-tl-2xl z-20"></div>
                    <div className="absolute top-0 right-0 w-12 h-12 border-t border-r border-indigo-500/40 rounded-tr-2xl z-20"></div>
                    <div className="absolute bottom-0 left-0 w-12 h-12 border-b border-l border-indigo-500/40 rounded-bl-2xl z-20"></div>
                    <div className="absolute bottom-0 right-0 w-12 h-12 border-b border-r border-indigo-500/40 rounded-br-2xl z-20"></div>

                    <Webcam
                        ref={webcamRef}
                        audio={false}
                        className={`w-full h-full object-cover transition-all duration-1000 ${!isDetecting ? 'opacity-20 blur-xl scale-110' : 'opacity-100 scale-100'}`}
                        screenshotFormat="image/jpeg"
                        videoConstraints={{ facingMode: "user" }}
                    />

                    <AnimatePresence>
                    {isDetecting && processedFrame && (
                        <motion.img 
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 0.9 }}
                            exit={{ opacity: 0 }}
                            src={processedFrame} 
                            alt="AI Overlay" 
                            className="absolute inset-0 w-full h-full object-cover z-10 pointer-events-none mix-blend-screen" 
                        />
                    )}
                    </AnimatePresence>

                    {/* HUD Overlays */}
                    <div className="absolute inset-x-10 top-10 z-30 flex justify-between items-start pointer-events-none">
                        <div className="space-y-1">
                            <motion.div 
                                animate={{ opacity: [0.6, 1, 0.6] }}
                                transition={{ duration: 2, repeat: Infinity }}
                                className="flex items-center gap-2 bg-black/60 backdrop-blur px-3 py-1.5 rounded-lg border border-white/5 overflow-hidden"
                            >
                                <div className="w-1.5 h-1.5 rounded-full bg-red-500" />
                                <span className="text-[10px] font-mono text-white tracking-[0.3em] font-bold uppercase">Live Stream</span>
                            </motion.div>
                            <p className="text-[9px] font-mono text-zinc-500 pl-1">MTX-FEED : {new Date().toLocaleTimeString()}</p>
                        </div>
                        
                        <div className="flex gap-3">
                            <MetricTag label="LATENCY" value={`${metrics.latency}ms`} color={metrics.latency > 150 ? "orange" : "emerald"} />
                            <MetricTag label="AI CORE" value={`${metrics.aiLatency}ms`} color="indigo" />
                            <MetricTag label="REFRESH" value={`${metrics.fps} FPS`} color="emerald" />
                        </div>
                    </div>

                    <AnimatePresence>
                    {!isDetecting && (
                        <motion.div 
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="absolute inset-0 flex flex-col items-center justify-center text-zinc-500 z-30 bg-zinc-950/20"
                        >
                            <div className="relative">
                                <motion.div 
                                    animate={{ rotate: 360 }}
                                    transition={{ duration: 10, repeat: Infinity, ease: 'linear' }}
                                    className="absolute inset-0 w-24 h-24 rounded-full border border-dashed border-indigo-500/20" 
                                />
                                <div className="w-20 h-20 rounded-full bg-indigo-500/5 border border-white/5 flex items-center justify-center mb-6 shadow-[0_0_40px_rgba(99,102,241,0.05)]">
                                    <Camera size={32} className="text-zinc-700" />
                                </div>
                            </div>
                            <h3 className="text-lg font-outfit text-zinc-200 font-medium mb-2 tracking-wide uppercase">Vision Module Offline</h3>
                            <p className="text-[10px] text-zinc-600 max-w-sm text-center font-mono uppercase tracking-[0.2em] leading-relaxed">Engage manual activation to initiate neural network processing</p>
                        </motion.div>
                    )}
                    </AnimatePresence>

                    {/* Bottom HUD Bar */}
                    <div className="absolute inset-x-0 bottom-0 py-8 px-10 z-30 bg-gradient-to-t from-black/90 to-transparent flex justify-between items-end">
                        <div className="flex gap-8">
                            <div className="space-y-2">
                                <div className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest flex items-center gap-2">
                                   <div className="w-1 h-1 rounded-full bg-indigo-500" /> Detected Units
                                </div>
                                <div className="text-3xl font-mono text-white leading-none font-bold tabular-nums">0{activeObjects.size}</div>
                            </div>
                            <div className="w-px h-10 bg-white/10 self-center" />
                            <div className="space-y-2">
                                <div className="text-[9px] font-mono text-zinc-500 uppercase tracking-widest flex items-center gap-2">
                                   <div className="w-1 h-1 rounded-full bg-emerald-500" /> Signal Strength
                                </div>
                                <div className="text-xl font-mono text-zinc-200 leading-none tabular-nums italic">99.8%</div>
                            </div>
                        </div>
                        
                        <div className="flex flex-col items-end gap-2">
                            <div className="flex gap-1 items-end h-8">
                                {fpsHistory.map((val, i) => (
                                    <motion.div 
                                        key={i} 
                                        initial={{ height: 4 }}
                                        animate={{ height: Math.max(4, Math.min(val * 1.5, 30)) }}
                                        className={`w-1.5 rounded-t-full transition-colors duration-500 ${val > 10 ? 'bg-indigo-500 opacity-80' : 'bg-zinc-800'}`} 
                                    />
                                ))}
                            </div>
                            <span className="text-[8px] font-mono text-zinc-500 uppercase tracking-widest">Telemetry Stream Trend</span>
                        </div>
                    </div>
                </motion.div>

                {/* Quick Controls Section */}
                <div className="h-28 glass-panel rounded-2xl p-6 flex items-center gap-10 bg-zinc-950/40 border-white/5">
                    <div className="space-y-3 flex-1">
                        <div className="flex justify-between items-center">
                            <div className="flex items-center gap-2">
                                <div className="p-1 rounded bg-indigo-500/10 text-indigo-400">
                                    <Waves size={12} />
                                </div>
                                <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-widest font-bold">Neural Sensitivity</span>
                            </div>
                            <span className="text-xs font-mono text-indigo-400 font-bold bg-indigo-500/5 px-2 py-0.5 rounded border border-indigo-500/20">{Math.round(confidence * 100)}%</span>
                        </div>
                        <input 
                            type="range" 
                            min="10" max="95" step="5" 
                            value={confidence * 100} 
                            onChange={(e) => setConfidence(parseFloat(e.target.value) / 100)}
                            className="w-full accent-indigo-500 bg-zinc-800 rounded-full h-1 outline-none appearance-none cursor-pointer hover:bg-zinc-700 transition-colors"
                        />
                    </div>
                    
                    <div className="h-10 w-px bg-white/5" />
                    
                    <motion.button
                        layout
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={toggleDetection}
                        className={`group relative h-14 min-w-[220px] flex items-center justify-center gap-3 px-8 rounded-xl font-bold uppercase tracking-[0.2em] text-[10px] transition-all overflow-hidden ${
                            isDetecting 
                            ? 'bg-zinc-900 text-zinc-300 border border-white/5 hover:bg-zinc-800' 
                            : 'bg-indigo-600 text-white shadow-[0_0_30px_rgba(99,102,241,0.25)] hover:bg-indigo-500'
                        }`}
                    >
                        {isDetecting ? (
                            <>
                                <StopCircle size={18} className="text-zinc-500" />
                                <span>Terminate Neural Link</span>
                            </>
                        ) : (
                            <>
                                <Play size={18} fill="currentColor" />
                                <span>Initiate Vision Feed</span>
                            </>
                        )}
                        <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </motion.button>
                    
                    <div className="h-10 w-px bg-white/5" />

                    <div className="flex gap-4">
                        <ControlSquare icon={<Settings2 size={18} />} label="CORE" />
                        <ControlSquare icon={<Box size={18} />} label="OBJ" />
                    </div>
                </div>
            </div>

            {/* Sidebar Inspector Panel */}
            <div className="flex-1 min-w-[340px] flex flex-col gap-6">
                
                {/* Mode Selector */}
                <div className="glass-card p-6 bg-zinc-900/30 border-white/5">
                    <h3 className="text-[10px] font-bold text-zinc-400 mb-6 flex items-center gap-2 uppercase tracking-[0.2em]">
                        <Cpu size={14} className="text-indigo-500" /> Filter Processing Array
                    </h3>
                    <div className="grid grid-cols-1 gap-2.5">
                        <ModeButton 
                            active={cvMode === 'standard'} 
                            onClick={() => setCvMode('standard')} 
                            title="Base Oversight" 
                            desc="Raw YOLO Neural Matrix" 
                            icon={<Zap size={14} />}
                        />
                        <ModeButton 
                            active={cvMode === 'tracking'} 
                            onClick={() => setCvMode('tracking')} 
                            title="Persistent IDs" 
                            desc="Unit Vector Correlation" 
                            icon={<Target size={14} />}
                        />
                        <ModeButton 
                            active={cvMode === 'blur_bg'} 
                            onClick={() => setCvMode('blur_bg')} 
                            title="Selective Focus" 
                            desc="Neural Background Isolation" 
                            icon={<Layers size={14} />}
                        />
                         <ModeButton 
                            active={cvMode === 'edges'} 
                            onClick={() => setCvMode('edges')} 
                            title="Vector Mesh" 
                            desc="Edge Extraction Cascade" 
                            icon={<Waves size={14} />}
                        />
                    </div>
                </div>

                {/* Event Feed - The Terminal */}
                <div className="glass-card flex-1 flex flex-col bg-zinc-900/30 border-white/5 overflow-hidden">
                    <div className="p-5 border-b border-white/5 flex items-center justify-between bg-black/10">
                        <h3 className="text-[10px] font-bold text-zinc-100 flex items-center gap-2 uppercase tracking-[0.2em]">
                            <Terminal size={14} className="text-indigo-500" /> System Log FLUX
                        </h3>
                        <div className="flex items-center gap-2">
                             <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                             <span className="text-[9px] font-mono text-emerald-500 uppercase font-bold">Online</span>
                        </div>
                    </div>
                    
                    <div className="flex-1 p-5 overflow-y-auto font-mono text-[9px] scroll-smooth">
                        <AnimatePresence mode='popLayout'>
                        {logs.length === 0 ? (
                             <motion.div 
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                className="text-zinc-600 italic px-2 py-4 flex items-center gap-3"
                            >
                                <Info size={14} />
                                WAITING_FOR_TELEMETRY_UPLINK...
                            </motion.div>
                         ) : (
                             <div className="flex flex-col gap-2.5">
                                 {logs.map((log, idx) => (
                                     <motion.div 
                                        layout
                                        initial={{ opacity: 0, x: -10 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        key={log.id} 
                                        className="group border-l border-zinc-800 pl-4 py-1.5 hover:border-indigo-500/50 hover:bg-white/5 transition-all rounded-r-md"
                                     >
                                        <div className="flex justify-between items-center mb-1">
                                            <span className="text-zinc-600 font-bold">[{log.time}]</span>
                                            <div className="w-1 h-3 bg-zinc-800 rounded-full group-hover:bg-indigo-500/30" />
                                        </div>
                                        <span className={`leading-relaxed uppercase tracking-wide group-hover:text-white transition-colors ${idx === 0 ? 'text-indigo-400 font-bold' : 'text-zinc-400 font-medium'}`}>
                                            {log.msg}
                                        </span>
                                     </motion.div>
                                 ))}
                             </div>
                         )}
                         </AnimatePresence>
                    </div>
                    
                    <div className="p-4 bg-black/30 border-t border-white/5">
                        <div className="flex items-center gap-2.5 px-2 text-[9px] text-indigo-500/50 font-mono italic">
                            <div className="w-1 h-1 bg-indigo-500/30 rounded-full animate-ping" />
                            AEGIS-SYSTEM-ACTIVE: TAIL -F VISION.LOG
                        </div>
                    </div>
                </div>

            </div>

        </div>
      </main>
    </div>
  );
}

// Sub-components
function NavItem({ icon, label, active = false }) {
  return (
    <motion.button 
        whileHover={{ x: 4, backgroundColor: 'rgba(255,255,255,0.03)' }}
        className={`nav-item w-full relative group ${active ? 'nav-item-active' : 'text-zinc-500 hover:text-zinc-200'}`}
    >
      <span className="shrink-0 transition-colors group-hover:text-indigo-400">{icon}</span>
      <span className="hidden md:block text-[10px] font-bold uppercase tracking-[0.2em]">{label}</span>
      {active && (
        <motion.div 
            layoutId="sidebar-active"
            className="ml-auto w-1 h-1 rounded-full bg-indigo-500 shadow-[0_0_12px_rgba(99,102,241,1)]" 
        />
      )}
    </motion.button>
  );
}

function MetricTag({ label, value, color }) {
  const colors = {
      indigo: "text-indigo-400 border-indigo-500/20 bg-indigo-500/5",
      emerald: "text-emerald-400 border-emerald-500/20 bg-emerald-500/5",
      orange: "text-orange-400 border-orange-500/20 bg-orange-500/5"
  };
  return (
    <div className={`px-3 py-1.5 rounded-lg border flex flex-col items-center min-w-[70px] backdrop-blur-md ${colors[color]}`}>
        <span className="text-[8px] font-mono font-bold opacity-50 mb-0.5 tracking-tighter">{label}</span>
        <span className="text-[11px] font-mono font-bold tabular-nums">{value}</span>
    </div>
  );
}

function ModeButton({ active, onClick, title, desc, icon }) {
    return (
        <motion.button 
            whileHover={{ scale: 1.01, backgroundColor: active ? 'rgba(99, 102, 241, 0.15)' : 'rgba(255,255,255,0.05)' }}
            whileTap={{ scale: 0.99 }}
            onClick={onClick}
            className={`w-full text-left p-4 rounded-xl border transition-all duration-500 flex items-center gap-4 ${
                active 
                ? 'bg-indigo-500/10 border-indigo-500/40 shadow-[0_0_20px_rgba(99,102,241,0.1)]' 
                : 'bg-zinc-800/10 border-white/5 hover:border-white/10'
            }`}
        >
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${active ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'bg-zinc-800 text-zinc-500'}`}>
                {icon}
            </div>
            <div className="flex-1">
                <p className={`text-[11px] font-bold uppercase tracking-widest ${active ? 'text-indigo-400' : 'text-zinc-300'}`}>{title}</p>
                <p className="text-[9px] text-zinc-500 font-mono mt-0.5 opacity-60 tracking-tight">{desc}</p>
            </div>
            {active && (
                <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,1)]" />
            )}
        </motion.button>
    );
}

function ControlSquare({ icon, label }) {
    return (
        <motion.button 
            whileHover={{ scale: 1.05, y: -2 }}
            whileTap={{ scale: 0.95 }}
            className="flex flex-col items-center gap-2 group"
        >
            <div className="w-12 h-12 glass-panel rounded-xl flex items-center justify-center text-zinc-500 group-hover:text-indigo-400 group-hover:bg-indigo-500/5 group-hover:border-indigo-500/30 transition-all duration-300 shadow-sm">
                {icon}
            </div>
            <span className="text-[8px] font-bold text-zinc-600 group-hover:text-indigo-500 uppercase tracking-widest">{label}</span>
        </motion.button>
    );
}

export default App;



