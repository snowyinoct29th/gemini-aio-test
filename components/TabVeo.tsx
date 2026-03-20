import React, { useState, useEffect } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Film, Play, Loader2, Download, Key, Plus, Sparkles, Clapperboard, Zap, Image as ImageIcon } from 'lucide-react';

interface TabVeoProps {
  apiKey: string;
}

const TabVeo: React.FC<TabVeoProps> = ({ apiKey }) => {
  const [hasKey, setHasKey] = useState(false);
  const [checkingKey, setCheckingKey] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  
  // Generation State
  const [generatedVideos, setGeneratedVideos] = useState<{uri: string, blobUrl: string}[]>([]);
  const [status, setStatus] = useState<string>('');
  
  // Extension State
  const [videoToExtend, setVideoToExtend] = useState<any | null>(null);

  useEffect(() => {
    checkApiKeyStatus();
  }, []);

  const checkApiKeyStatus = async () => {
    if ((window as any).aistudio) {
      try {
        const has = await (window as any).aistudio.hasSelectedApiKey();
        setHasKey(has);
      } catch (e) { console.error(e); }
    } else {
        setHasKey(true); 
    }
    setCheckingKey(false);
  };

  const handleSelectKey = async () => {
    if ((window as any).aistudio) {
      await (window as any).aistudio.openSelectKey();
      setHasKey(true);
    }
  };

  // Helper to generate a valid high-res image for API consumption
  const getPlaceholderImage = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 720;
      const ctx = canvas.getContext('2d');
      if (ctx) {
          // Create a gradient background
          const grd = ctx.createLinearGradient(0, 0, 1280, 720);
          grd.addColorStop(0, "#1e1b4b"); // dark indigo
          grd.addColorStop(1, "#4c1d95"); // dark purple
          ctx.fillStyle = grd;
          ctx.fillRect(0, 0, 1280, 720);
          
          // Draw some shapes
          ctx.fillStyle = "rgba(255,255,255,0.1)";
          ctx.beginPath();
          ctx.arc(640, 360, 200, 0, 2 * Math.PI);
          ctx.fill();

          ctx.fillStyle = "white";
          ctx.font = "bold 60px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("Gemini Veo Input", 640, 360);
      }
      return canvas.toDataURL('image/png').split(',')[1];
  };

  const generateVideo = async (prompt: string, resolution: '720p' | '1080p' = '720p', isExtension = false, useImage = false) => {
    if (isGenerating) return;
    const ai = new GoogleGenAI({ apiKey });
    setIsGenerating(true);
    setStatus('Initializing Veo...');

    try {
      let operation;
      
      if (isExtension && videoToExtend) {
          operation = await ai.models.generateVideos({
              model: 'veo-3.1-generate-preview', 
              prompt: prompt,
              video: videoToExtend, 
              config: {
                  numberOfVideos: 1,
                  resolution: '720p',
                  aspectRatio: '16:9'
              }
          });
      } else if (useImage) {
          // Image-to-Video
          const b64Data = getPlaceholderImage();
          operation = await ai.models.generateVideos({
            model: 'veo-3.1-fast-generate-preview', 
            prompt: prompt,
            image: {
                imageBytes: b64Data,
                mimeType: 'image/png'
            },
            config: { numberOfVideos: 1, resolution: '720p', aspectRatio: '16:9' }
          });
      } else {
          // Text-to-Video
          operation = await ai.models.generateVideos({
            model: 'veo-3.1-fast-generate-preview', 
            prompt: prompt,
            config: { numberOfVideos: 1, resolution, aspectRatio: '16:9' }
          });
      }

      setStatus('Veo is rendering (1-2 mins)...');

      while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 5000));
        operation = await ai.operations.getVideosOperation({ operation: operation });
        setStatus('Rendering frames...');
      }

      const videoResult = operation.response?.generatedVideos?.[0]?.video;
      const uri = videoResult?.uri;
      
      if (uri) {
          setStatus('Downloading video...');
          const vidResponse = await fetch(`${uri}&key=${process.env.API_KEY}`);
          if (!vidResponse.ok) throw new Error("Failed to download video bytes");
          const blob = await vidResponse.blob();
          const blobUrl = URL.createObjectURL(blob);
          
          setGeneratedVideos(prev => [{ uri, blobUrl }, ...prev]);
          // Store metadata for potential extension
          setVideoToExtend(videoResult); 
          setStatus('Complete!');
      } else {
          throw new Error("No video URI returned");
      }

    } catch (e: any) {
        console.error(e);
        setStatus(`Error: ${e.message}`);
        if (e.message?.includes("Requested entity was not found")) setHasKey(false);
    } finally {
        setIsGenerating(false);
    }
  };

  if (checkingKey) return <div className="flex h-full items-center justify-center"><Loader2 className="animate-spin"/></div>;
  if (!hasKey) return (
      <div className="flex flex-col items-center justify-center h-full text-center p-8">
        <button onClick={handleSelectKey} className="bg-primary text-white px-6 py-3 rounded-lg font-bold flex gap-2"><Key/> Select API Key for Veo</button>
      </div>
  );

  return (
    <div className="flex flex-col md:flex-row h-full gap-6">
      <div className="w-full md:w-1/3 flex flex-col space-y-4">
        <div className="bg-card p-6 rounded-xl border border-gray-700 shadow-xl h-full flex flex-col">
           <div className="flex items-center gap-2 mb-6 text-purple-400 border-b border-gray-700 pb-4">
               <Film size={24} /> <h2 className="text-xl font-bold text-white">Veo Studio (One-Click)</h2>
           </div>
           
           <div className="space-y-4 flex-1">
               <p className="text-sm text-gray-400 mb-4">Select a preset to generate a video instantly. Veo-3.1-Fast allows for quick iterations.</p>
               
               {!videoToExtend ? (
                 <div className="grid gap-3">
                    <button onClick={() => generateVideo("A cinematic drone shot of a futuristic neon city at night, rain reflecting lights", '1080p')} disabled={isGenerating} className="group relative p-4 bg-gray-800 hover:bg-purple-900/20 border border-gray-700 hover:border-purple-500/50 rounded-xl text-left transition-all">
                        <div className="flex items-center gap-3">
                            <div className="bg-purple-500/20 p-2 rounded-lg text-purple-400 group-hover:text-purple-300"><Clapperboard size={20}/></div>
                            <div>
                                <h3 className="font-bold text-gray-200">Cinematic Cyberpunk</h3>
                                <p className="text-[10px] text-gray-500">1080p • Text-to-Video</p>
                            </div>
                        </div>
                    </button>

                    <button onClick={() => generateVideo("A cute robot playing with a butterfly", '720p')} disabled={isGenerating} className="group relative p-4 bg-gray-800 hover:bg-pink-900/20 border border-gray-700 hover:border-pink-500/50 rounded-xl text-left transition-all">
                        <div className="flex items-center gap-3">
                            <div className="bg-pink-500/20 p-2 rounded-lg text-pink-400 group-hover:text-pink-300"><Sparkles size={20}/></div>
                            <div>
                                <h3 className="font-bold text-gray-200">3D Animation</h3>
                                <p className="text-[10px] text-gray-500">720p • Text-to-Video</p>
                            </div>
                        </div>
                    </button>
                    
                    {/* NEW: Image to Video */}
                    <button onClick={() => generateVideo("The camera flies through the scene", '720p', false, true)} disabled={isGenerating} className="group relative p-4 bg-gray-800 hover:bg-blue-900/20 border border-gray-700 hover:border-blue-500/50 rounded-xl text-left transition-all">
                        <div className="flex items-center gap-3">
                            <div className="bg-blue-500/20 p-2 rounded-lg text-blue-400 group-hover:text-blue-300"><ImageIcon size={20}/></div>
                            <div>
                                <h3 className="font-bold text-gray-200">Animate Image</h3>
                                <p className="text-[10px] text-gray-500">720p • Image-to-Video</p>
                            </div>
                        </div>
                    </button>

                 </div>
               ) : (
                 <div className="bg-blue-900/10 border border-blue-500/30 rounded-xl p-4">
                     <h3 className="font-bold text-blue-300 mb-2 flex items-center gap-2"><Plus size={16}/> Edit Mode</h3>
                     <p className="text-xs text-blue-200 mb-4">The last generated video is ready to be extended.</p>
                     <div className="flex gap-2">
                        <button onClick={() => generateVideo("The camera pans up to reveal a giant spaceship", '720p', true)} disabled={isGenerating} className="flex-1 bg-blue-600 hover:bg-blue-500 text-white py-2 rounded-lg text-xs font-bold">
                             Extend: "Reveal Spaceship"
                        </button>
                        <button onClick={() => setVideoToExtend(null)} className="px-3 bg-gray-700 hover:bg-gray-600 text-white rounded-lg text-xs">
                             Cancel
                        </button>
                     </div>
                 </div>
               )}
           </div>
        </div>
      </div>

      <div className="flex-1 bg-black/40 rounded-xl border border-gray-700 flex items-center justify-center overflow-hidden relative p-4 flex-col gap-4">
          {isGenerating && <div className="text-purple-300 font-mono text-sm animate-pulse flex items-center gap-2"><Loader2 className="animate-spin"/> {status}</div>}
          
          <div className="flex-1 w-full overflow-y-auto flex flex-col items-center gap-4">
            {generatedVideos.length === 0 && !isGenerating && (
                <div className="text-center text-gray-600">
                    <Film size={48} className="mx-auto mb-2 opacity-20"/>
                    <p>Select a preset to generate video</p>
                </div>
            )}
            {generatedVideos.map((vid, idx) => (
                <div key={idx} className="w-full max-w-lg bg-black rounded-lg overflow-hidden border border-gray-800">
                    <video src={vid.blobUrl} controls className="w-full" autoPlay loop muted/>
                    <div className="p-2 flex justify-between bg-gray-900">
                        <span className="text-xs text-gray-500">Result #{generatedVideos.length - idx}</span>
                        <a href={vid.blobUrl} download="veo.mp4" className="text-purple-400 hover:text-purple-300"><Download size={16}/></a>
                    </div>
                </div>
            ))}
          </div>
      </div>
    </div>
  );
};

export default TabVeo;