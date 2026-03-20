import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { Video, Mic, StopCircle, Radio, Loader2, Volume2, VideoOff } from 'lucide-react';
import { createPcmBlob, decodeAudioBuffer } from '../utils/audio';

interface TabLiveProps {
  apiKey: string;
}

const TabLive: React.FC<TabLiveProps> = ({ apiKey }) => {
  const [isConnected, setIsConnected] = useState(false);
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [status, setStatus] = useState('Ready to connect');
  const [volume, setVolume] = useState(0); // For visualizing mic

  // Refs for media management
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  
  // Refs for audio context and processing
  const audioContextRef = useRef<AudioContext | null>(null);
  const outputContextRef = useRef<AudioContext | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);

  // Refs for playback scheduling
  const nextStartTimeRef = useRef<number>(0);
  const audioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  
  // Ref for cleanup
  const activeSessionRef = useRef<any>(null); // To track close
  const frameIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    // Cleanup on unmount
    return () => {
      disconnect();
    };
  }, []);

  const connect = async () => {
    if (isConnected) return;
    setStatus('Initializing media...');

    try {
      // 1. Get User Media
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 16000,
          channelCount: 1,
          echoCancellation: true,
          autoGainControl: true,
          noiseSuppression: true,
        },
        video: true
      });
      streamRef.current = stream;

      // 2. Setup Video Preview
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }

      // 3. Setup Audio Input (16kHz context)
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const inputContext = new AudioContextClass({ sampleRate: 16000 });
      audioContextRef.current = inputContext;
      
      const source = inputContext.createMediaStreamSource(stream);
      sourceNodeRef.current = source;
      
      // ScriptProcessor for raw PCM access (buffer size 4096 = ~256ms latency)
      const processor = inputContext.createScriptProcessor(4096, 1, 1);
      scriptProcessorRef.current = processor;

      // 4. Setup Audio Output (24kHz context for higher quality playback)
      const outputContext = new AudioContextClass({ sampleRate: 24000 });
      outputContextRef.current = outputContext;
      const gainNode = outputContext.createGain();
      gainNode.connect(outputContext.destination);
      gainNodeRef.current = gainNode;
      nextStartTimeRef.current = outputContext.currentTime; // Reset timing

      setStatus('Connecting to Gemini Live...');

      // 5. Initialize Client
      const ai = new GoogleGenAI({ apiKey });
      
      // 6. Connect Session
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } }
            },
            systemInstruction: "You are a helpful AI assistant. You can see and hear the user. Be concise.",
        },
        callbacks: {
            onopen: () => {
                setStatus('Connected! Start talking.');
                setIsConnected(true);

                // --- Start Audio Streaming ---
                processor.onaudioprocess = (e) => {
                    const inputData = e.inputBuffer.getChannelData(0);
                    
                    // Visualization
                    let sum = 0;
                    for(let i =0; i<inputData.length; i+=100) sum += Math.abs(inputData[i]);
                    setVolume(Math.min(100, (sum / (inputData.length/100)) * 500));

                    const pcmBlob = createPcmBlob(inputData);
                    sessionPromise.then(session => session.sendRealtimeInput({ media: pcmBlob }));
                };
                source.connect(processor);
                processor.connect(inputContext.destination); // Required for Chrome to activate processor

                // --- Start Video Streaming ---
                if (frameIntervalRef.current) clearInterval(frameIntervalRef.current);
                const FRAME_RATE = 2; // Limit fps to save bandwidth/tokens
                
                frameIntervalRef.current = window.setInterval(() => {
                    if (!canvasRef.current || !videoRef.current) return;
                    
                    const canvas = canvasRef.current;
                    const video = videoRef.current;
                    const ctx = canvas.getContext('2d');
                    if (!ctx) return;

                    canvas.width = video.videoWidth * 0.5; // Downscale for performance
                    canvas.height = video.videoHeight * 0.5;
                    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

                    // Convert to base64
                    const base64Data = canvas.toDataURL('image/jpeg', 0.6).split(',')[1];
                    
                    sessionPromise.then(session => {
                         session.sendRealtimeInput({ 
                             media: { mimeType: 'image/jpeg', data: base64Data } 
                         });
                    });

                }, 1000 / FRAME_RATE);
            },
            onmessage: async (msg: LiveServerMessage) => {
                // Handle Audio Output
                const base64Audio = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
                if (base64Audio && outputContextRef.current && gainNodeRef.current) {
                    const ctx = outputContextRef.current;
                    const buffer = await decodeAudioBuffer(base64Audio, ctx);
                    
                    const source = ctx.createBufferSource();
                    source.buffer = buffer;
                    source.connect(gainNodeRef.current);
                    
                    // Schedule gapless playback
                    const startTime = Math.max(ctx.currentTime, nextStartTimeRef.current);
                    source.start(startTime);
                    nextStartTimeRef.current = startTime + buffer.duration;
                    
                    source.onended = () => {
                        audioSourcesRef.current.delete(source);
                    };
                    audioSourcesRef.current.add(source);
                }

                // Handle Interruption (User spoke, stop playback)
                if (msg.serverContent?.interrupted) {
                    audioSourcesRef.current.forEach(s => {
                        try { s.stop(); } catch(e){}
                    });
                    audioSourcesRef.current.clear();
                    nextStartTimeRef.current = outputContextRef.current ? outputContextRef.current.currentTime : 0;
                }
            },
            onclose: () => {
                setStatus("Disconnected");
                setIsConnected(false);
            },
            onerror: (err) => {
                console.error(err);
                setStatus("Error: " + err.message);
                setIsConnected(false);
            }
        }
      });
      
      activeSessionRef.current = sessionPromise;

    } catch (err: any) {
        console.error(err);
        setStatus("Connection Failed: " + err.message);
        disconnect();
    }
  };

  const disconnect = () => {
    // 1. Close Session
    if (activeSessionRef.current) {
        activeSessionRef.current.then((session: any) => {
            try { session.close(); } catch(e){}
        });
        activeSessionRef.current = null;
    }

    // 2. Stop intervals
    if (frameIntervalRef.current) {
        clearInterval(frameIntervalRef.current);
        frameIntervalRef.current = null;
    }

    // 3. Stop Audio Input
    if (scriptProcessorRef.current) {
        scriptProcessorRef.current.disconnect();
        scriptProcessorRef.current.onaudioprocess = null;
    }
    if (sourceNodeRef.current) {
        sourceNodeRef.current.disconnect();
    }
    if (audioContextRef.current) {
        audioContextRef.current.close();
    }

    // 4. Stop Output
    audioSourcesRef.current.forEach(s => {
        try { s.stop(); } catch(e){}
    });
    audioSourcesRef.current.clear();
    if (outputContextRef.current) {
        outputContextRef.current.close();
    }

    // 5. Stop Tracks
    if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
        streamRef.current = null;
    }

    setIsConnected(false);
    setStatus("Ready to connect");
    setVolume(0);
  };

  const toggleVideo = () => {
      if (streamRef.current) {
          const videoTrack = streamRef.current.getVideoTracks()[0];
          if (videoTrack) {
              videoTrack.enabled = !videoTrack.enabled;
              setIsVideoEnabled(videoTrack.enabled);
          }
      }
  };

  return (
    <div className="flex flex-col h-full gap-6 max-w-4xl mx-auto">
        {/* Status Bar */}
        <div className="bg-card border border-gray-700 p-4 rounded-xl flex items-center justify-between shadow-lg">
            <div className="flex items-center gap-3">
                <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-red-500 animate-pulse' : 'bg-gray-500'}`}></div>
                <span className={`font-mono text-sm ${isConnected ? 'text-red-400 font-bold' : 'text-gray-400'}`}>
                    {isConnected ? 'LIVE ON AIR' : 'OFFLINE'}
                </span>
                <span className="text-gray-600">|</span>
                <span className="text-sm text-gray-300">{status}</span>
            </div>
            
            {isConnected && (
                <div className="flex items-center gap-2">
                    <Volume2 size={16} className={volume > 0 ? "text-green-400" : "text-gray-600"}/>
                    <div className="w-20 h-1 bg-gray-700 rounded-full overflow-hidden">
                        <div className="h-full bg-green-500 transition-all duration-75" style={{ width: `${volume}%` }}></div>
                    </div>
                </div>
            )}
        </div>

        {/* Main Interface */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* Video Preview */}
            <div className="md:col-span-2 relative bg-black rounded-2xl overflow-hidden border border-gray-800 shadow-2xl flex flex-col">
                <video 
                    ref={videoRef} 
                    className={`w-full h-full object-cover ${!isVideoEnabled ? 'opacity-0' : ''}`}
                    muted 
                    playsInline 
                    autoPlay
                />
                
                {!isVideoEnabled && (
                    <div className="absolute inset-0 flex items-center justify-center text-gray-500 flex-col gap-2">
                        <VideoOff size={48} />
                        <span>Camera Disabled</span>
                    </div>
                )}
                
                {/* Overlay Controls */}
                <div className="absolute bottom-6 left-0 right-0 flex justify-center gap-6">
                    <button 
                        onClick={isConnected ? disconnect : connect}
                        className={`w-16 h-16 rounded-full flex items-center justify-center shadow-lg transition-all transform hover:scale-105 ${
                            isConnected ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'
                        }`}
                    >
                        {isConnected ? <StopCircle size={32} fill="white" className="text-white"/> : <Radio size={32} className="text-white"/>}
                    </button>
                    
                    <button 
                        onClick={toggleVideo}
                        disabled={!isConnected}
                        className={`w-12 h-12 rounded-full flex items-center justify-center shadow-lg backdrop-blur-md transition-all ${
                            !isConnected ? 'bg-gray-800/50 text-gray-500' :
                            isVideoEnabled ? 'bg-white/20 hover:bg-white/30 text-white' : 'bg-red-500/80 text-white'
                        }`}
                    >
                        {isVideoEnabled ? <Video size={20} /> : <VideoOff size={20} />}
                    </button>
                    
                     <button 
                        className="w-12 h-12 rounded-full flex items-center justify-center shadow-lg bg-white/20 backdrop-blur-md text-white cursor-default"
                    >
                        <Mic size={20} />
                    </button>
                </div>
            </div>

            {/* Side Panel / Info */}
            <div className="bg-card rounded-2xl border border-gray-700 p-6 flex flex-col gap-4">
                <div className="text-center mb-4">
                    <div className="w-16 h-16 bg-blue-500/20 rounded-full flex items-center justify-center mx-auto mb-3">
                        <Radio size={32} className="text-blue-400" />
                    </div>
                    <h3 className="text-xl font-bold text-white">Gemini Live</h3>
                    <p className="text-xs text-gray-400 mt-1">Real-time Multimodal Streaming</p>
                </div>
                
                <div className="space-y-3 text-sm text-gray-300">
                    <div className="bg-dark p-3 rounded-lg border border-gray-600 flex items-center gap-3">
                        <Mic size={16} className="text-green-400"/>
                        <span>16kHz Audio Input</span>
                    </div>
                    <div className="bg-dark p-3 rounded-lg border border-gray-600 flex items-center gap-3">
                        <Volume2 size={16} className="text-purple-400"/>
                        <span>24kHz Audio Output</span>
                    </div>
                    <div className="bg-dark p-3 rounded-lg border border-gray-600 flex items-center gap-3">
                        <Video size={16} className="text-blue-400"/>
                        <span>Video Frame Streaming</span>
                    </div>
                </div>

                <div className="mt-auto bg-blue-900/20 p-4 rounded-lg border border-blue-900/50 text-xs text-blue-200">
                    <p className="mb-2 font-bold">Instructions:</p>
                    <ol className="list-decimal pl-4 space-y-1 opacity-80">
                        <li>Allow camera & microphone permissions.</li>
                        <li>Click the big button to connect.</li>
                        <li>Speak naturally. Gemini can see your video feed!</li>
                        <li>Use headphones to prevent echo.</li>
                    </ol>
                </div>
            </div>
        </div>

        {/* Hidden Canvas for Frame Processing */}
        <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};

export default TabLive;