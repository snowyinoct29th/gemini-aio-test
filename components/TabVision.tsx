import React, { useState, useRef } from 'react';
import { GoogleGenAI, Part } from '@google/genai';
import { ImagePlus, Send, Loader2, X, Link as LinkIcon, Monitor, Camera } from 'lucide-react';

interface TabVisionProps {
  apiKey: string;
}

const TabVision: React.FC<TabVisionProps> = ({ apiKey }) => {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [imageUrl, setImageUrl] = useState('');
  const [prompt, setPrompt] = useState('');
  const [result, setResult] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  // Hidden video/canvas for screen capture
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        setSelectedImage(base64String);
        setMimeType(file.type);
        setImageUrl(''); // Clear URL if upload
      };
      reader.readAsDataURL(file);
    }
  };

  const handleScreenCapture = async () => {
      try {
          const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
          const video = videoRef.current;
          const canvas = canvasRef.current;
          
          if (video && canvas) {
              video.srcObject = stream;
              await video.play();
              
              // Capture frame immediately
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              const ctx = canvas.getContext('2d');
              ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
              
              const base64 = canvas.toDataURL('image/jpeg');
              setSelectedImage(base64);
              setMimeType('image/jpeg');
              setImageUrl('');
              
              // Stop stream
              stream.getTracks().forEach(t => t.stop());
          }
      } catch (err) {
          console.error("Screen capture failed", err);
          alert("Failed to capture screen.");
      }
  };

  const clearImage = () => {
    setSelectedImage(null);
    setResult('');
    setImageUrl('');
  };

  const analyzeImage = async () => {
    if ((!selectedImage && !imageUrl) || !prompt.trim()) return;

    setIsLoading(true);
    setResult('');

    try {
      const ai = new GoogleGenAI({ apiKey });
      const parts: Part[] = [];

      if (selectedImage) {
        // Remove data URL prefix
        const base64Data = selectedImage.split(',')[1];
        parts.push({
          inlineData: {
            mimeType: mimeType,
            data: base64Data
          }
        });
      } else if (imageUrl) {
        parts.push({
            fileData: {
                fileUri: imageUrl,
                mimeType: 'image/jpeg'
            }
        });
      }
      
      parts.push({ text: prompt });

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts }
      });

      setResult(response.text || 'No description generated.');
    } catch (error: any) {
      setResult(`Error: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 h-full">
      {/* Hidden elements for capture */}
      <video ref={videoRef} className="hidden" />
      <canvas ref={canvasRef} className="hidden" />

      <div className="flex flex-col space-y-4">
        {/* Image Preview / Upload Area */}
        <div className="bg-card border-2 border-dashed border-gray-600 rounded-xl p-4 flex flex-col items-center justify-center min-h-[300px] relative transition-colors hover:border-gray-500 overflow-hidden">
          {selectedImage ? (
            <div className="relative w-full h-full flex items-center justify-center">
              <img 
                src={selectedImage} 
                alt="Upload preview" 
                className="max-h-[350px] w-full object-contain rounded-lg"
              />
              <button 
                onClick={clearImage}
                className="absolute top-2 right-2 bg-black/60 hover:bg-red-600 text-white p-2 rounded-full backdrop-blur-sm transition-colors"
              >
                <X size={20} />
              </button>
            </div>
          ) : imageUrl ? (
              <div className="relative w-full h-full flex items-center justify-center p-4">
                  <div className="text-center">
                    <LinkIcon className="mx-auto mb-2 text-primary" size={40}/>
                    <p className="text-sm text-gray-300 break-all">{imageUrl}</p>
                    <p className="text-xs text-gray-500 mt-2">Remote URL Preview might not load here due to CORS, but API will process it.</p>
                  </div>
                  <button 
                    onClick={clearImage}
                    className="absolute top-2 right-2 bg-black/60 hover:bg-red-600 text-white p-2 rounded-full backdrop-blur-sm"
                  >
                    <X size={20} />
                  </button>
              </div>
          ) : (
            <div className="text-center p-8">
              <ImagePlus size={48} className="text-gray-500 mb-4 mx-auto" />
              <p className="text-gray-300 font-medium mb-2">Drop an Image here</p>
              
              <div className="flex flex-col gap-3 mt-4">
                  <div className="flex gap-2 justify-center">
                      <label className="bg-primary/20 hover:bg-primary/30 text-primary px-4 py-2 rounded-lg font-medium cursor-pointer transition-colors text-sm flex items-center gap-2">
                        <Camera size={16}/> File
                        <input 
                            type="file" 
                            accept="image/*"
                            onChange={handleImageUpload}
                            className="hidden"
                        />
                      </label>
                      <button 
                        onClick={handleScreenCapture}
                        className="bg-purple-600/20 hover:bg-purple-600/30 text-purple-400 px-4 py-2 rounded-lg font-medium cursor-pointer transition-colors text-sm flex items-center gap-2"
                      >
                          <Monitor size={16}/> Screen
                      </button>
                  </div>

                  <div className="flex items-center gap-2 mt-2">
                      <span className="text-xs text-gray-500">OR URL</span>
                      <input 
                        type="text" 
                        placeholder="Paste image URL..." 
                        className="bg-dark border border-gray-700 rounded px-2 py-1 text-xs w-full focus:border-primary outline-none"
                        value={imageUrl}
                        onChange={(e) => setImageUrl(e.target.value)}
                      />
                  </div>
              </div>
            </div>
          )}
        </div>

        {/* Prompt Input */}
        <div className="bg-card p-4 rounded-xl border border-gray-700 shadow-lg">
            <label className="text-xs text-gray-400 font-bold uppercase mb-2 block">Prompt</label>
            <div className="flex gap-2">
                <input
                    type="text"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Ask about the image..."
                    className="flex-1 bg-dark border border-gray-600 rounded-lg px-4 py-2 text-white focus:border-primary outline-none focus:ring-1 focus:ring-primary"
                    onKeyDown={(e) => e.key === 'Enter' && analyzeImage()}
                />
                <button
                    onClick={analyzeImage}
                    disabled={isLoading || (!selectedImage && !imageUrl) || !prompt}
                    className="bg-primary hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed text-white p-3 rounded-lg transition-all"
                >
                    {isLoading ? <Loader2 className="animate-spin" size={20} /> : <Send size={20} />}
                </button>
            </div>
            
            <div className="mt-3 flex gap-2 overflow-x-auto pb-2 scrollbar-thin">
                {[
                    "What's in this image?", 
                    "Describe the colors", 
                    "Extract all text (OCR)", 
                    "Is this image safe for work?",
                    "Generate a creative title"
                ].map(p => (
                    <button 
                        key={p}
                        onClick={() => setPrompt(p)}
                        className="text-xs bg-gray-700 hover:bg-gray-600 text-gray-200 px-3 py-1.5 rounded-full whitespace-nowrap transition-colors border border-gray-600"
                    >
                        {p}
                    </button>
                ))}
            </div>
        </div>
      </div>

      <div className="bg-card rounded-xl border border-gray-700 p-6 flex flex-col h-full overflow-hidden shadow-lg">
        <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <span className="w-2 h-6 bg-secondary rounded-full shadow-[0_0_10px_rgba(16,185,129,0.5)]"></span>
            Analysis Result
        </h3>
        <div className="flex-1 bg-dark rounded-lg p-4 overflow-y-auto font-mono text-sm leading-relaxed text-gray-300 border border-gray-800">
            {isLoading ? (
                <div className="flex flex-col items-center justify-center h-full text-gray-500 gap-3">
                    <Loader2 className="animate-spin text-secondary" size={32} />
                    <p className="animate-pulse">Processing visual data...</p>
                </div>
            ) : result ? (
                <div className="whitespace-pre-wrap">{result}</div>
            ) : (
                <div className="h-full flex items-center justify-center text-gray-600 italic flex-col gap-2">
                    <ImagePlus size={32} className="opacity-20"/>
                    <span>Result will appear here...</span>
                </div>
            )}
        </div>
      </div>
    </div>
  );
};

export default TabVision;