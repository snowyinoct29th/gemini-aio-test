import React, { useState } from 'react';
import { GoogleGenAI, Part } from '@google/genai';
import { Video, Send, Loader2, AlertTriangle, FileVideo } from 'lucide-react';
import { fileToBase64 } from '../utils/media';

interface TabVideoProps {
  apiKey: string;
}

const TabVideo: React.FC<TabVideoProps> = ({ apiKey }) => {
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [prompt, setPrompt] = useState('Describe what happens in this video');
  const [result, setResult] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // 20MB check
      if (file.size > 20 * 1024 * 1024) {
          alert("For this demo, please use videos under 20MB to avoid browser base64 issues.");
          return;
      }
      setVideoFile(file);
      setResult('');
    }
  };

  const processVideo = async () => {
    if (!videoFile || !prompt) return;

    setIsLoading(true);
    setResult('');

    try {
      const ai = new GoogleGenAI({ apiKey });
      const base64Data = (await fileToBase64(videoFile)).split(',')[1];
      
      const parts: Part[] = [
        {
          inlineData: {
            mimeType: videoFile.type || 'video/mp4',
            data: base64Data
          }
        },
        { text: prompt }
      ];

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: { parts }
      });

      setResult(response.text || 'No analysis generated.');
    } catch (error: any) {
      setResult(`Error: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 h-full">
      <div className="flex flex-col space-y-4">
        {/* Upload & Preview */}
        <div className="bg-card rounded-xl border border-gray-700 p-4 min-h-[300px] flex flex-col gap-4">
           {!videoFile ? (
               <label className="flex-1 border-2 border-dashed border-gray-600 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-gray-500 hover:bg-gray-800/50 transition-all">
                   <Video size={48} className="text-gray-500 mb-4"/>
                   <span className="text-gray-300 font-medium">Upload Video</span>
                   <span className="text-xs text-gray-500 mt-2">MP4, WebM (Max 20MB)</span>
                   <input type="file" accept="video/*" onChange={handleFileUpload} className="hidden" />
               </label>
           ) : (
               <div className="relative flex-1 bg-black rounded-xl overflow-hidden flex flex-col">
                   <video 
                     src={URL.createObjectURL(videoFile)} 
                     controls 
                     className="w-full h-full object-contain max-h-[400px]" 
                   />
                   <div className="absolute top-2 right-2 flex gap-2">
                       <button onClick={() => setVideoFile(null)} className="bg-black/70 text-white px-2 py-1 text-xs rounded hover:bg-red-600 transition-colors">Change Video</button>
                   </div>
               </div>
           )}
           
           {videoFile && (
               <div className="bg-blue-900/20 border border-blue-900/50 p-3 rounded-lg flex items-center gap-2 text-xs text-blue-200">
                   <FileVideo size={16}/>
                   <span className="truncate">{videoFile.name}</span>
                   <span className="opacity-50 ml-auto">{(videoFile.size / 1024 / 1024).toFixed(1)} MB</span>
               </div>
           )}
        </div>

        {/* Prompt */}
        <div className="bg-card p-4 rounded-xl border border-gray-700">
            <label className="text-xs text-gray-400 font-bold uppercase mb-2 block">Prompt</label>
            <div className="flex gap-2">
                <input
                    type="text"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    className="flex-1 bg-dark border border-gray-600 rounded-lg px-4 py-2 text-white focus:border-primary outline-none"
                    onKeyDown={(e) => e.key === 'Enter' && processVideo()}
                />
                <button
                    onClick={processVideo}
                    disabled={isLoading || !videoFile}
                    className="bg-primary hover:bg-blue-600 disabled:opacity-50 text-white p-3 rounded-lg transition-all"
                >
                    {isLoading ? <Loader2 className="animate-spin" size={20} /> : <Send size={20} />}
                </button>
            </div>
            <div className="mt-3 flex gap-2 overflow-x-auto pb-2 scrollbar-thin">
                {["Describe what happens", "Transcribe speech", "What objects appear?", "Summary of events"].map(p => (
                    <button key={p} onClick={() => setPrompt(p)} className="text-xs bg-gray-700 hover:bg-gray-600 text-gray-200 px-3 py-1 rounded-full whitespace-nowrap transition-colors">
                        {p}
                    </button>
                ))}
            </div>
        </div>
      </div>

      {/* Output */}
      <div className="bg-card rounded-xl border border-gray-700 p-6 flex flex-col h-full overflow-hidden">
        <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <span className="w-2 h-6 bg-red-500 rounded-full"></span>
            Analysis Result
        </h3>
        <div className="flex-1 bg-dark rounded-lg p-4 overflow-y-auto font-mono text-sm leading-relaxed text-gray-300">
            {isLoading ? (
                <div className="flex flex-col items-center justify-center h-full text-gray-500 gap-3">
                    <Loader2 className="animate-spin text-red-500" size={32} />
                    <p>Watching video...</p>
                </div>
            ) : result ? (
                <div className="whitespace-pre-wrap">{result}</div>
            ) : (
                <div className="h-full flex items-center justify-center text-gray-600 italic">
                    Analysis will appear here...
                </div>
            )}
        </div>
      </div>
    </div>
  );
};

export default TabVideo;