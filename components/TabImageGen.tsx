import React, { useState } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Palette, Loader2, Download, Zap, Image as ImageIcon, User, Mountain, Edit } from 'lucide-react';

interface TabImageGenProps {
  apiKey: string;
}

const TabImageGen: React.FC<TabImageGenProps> = ({ apiKey }) => {
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activePrompt, setActivePrompt] = useState<string>('');

  // Generate a valid 512x512 red square for editing
  const getPlaceholderImage = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');
      if (ctx) {
          ctx.fillStyle = "#ef4444"; // red
          ctx.fillRect(0, 0, 512, 512);
          
          // Draw a simple shape in middle
          ctx.fillStyle = "#b91c1c"; // darker red
          ctx.fillRect(156, 156, 200, 200);
      }
      return canvas.toDataURL('image/png').split(',')[1];
  };

  const runTest = async (type: 'photo' | 'icon' | 'character' | 'edit') => {
    if (isLoading) return;
    setIsLoading(true);
    setError(null);
    setGeneratedImage(null);

    let prompt = "";
    let model = "";
    let sourceImage = null;
    
    // Switch to Gemini 3 Pro Image Preview for high quality instead of Imagen
    if (type === 'photo') {
        model = 'gemini-3-pro-image-preview';
        prompt = "A breathtaking photorealistic mountain landscape at sunset, 8k resolution, highly detailed, HDR.";
    } else if (type === 'icon') {
        model = 'gemini-2.5-flash-image'; // Nano/Flash is faster for simple things
        prompt = "A flat vector app icon of a rocket ship, minimalist design, blue gradient background.";
    } else if (type === 'character') {
        model = 'gemini-3-pro-image-preview';
        prompt = "A 3D render of a cute robot gardener holding a flower, pixar style, soft lighting.";
    } else if (type === 'edit') {
        model = 'gemini-2.5-flash-image';
        prompt = "Turn this red square into a shiny red ruby gemstone.";
        sourceImage = getPlaceholderImage();
    }
    
    setActivePrompt(prompt);

    try {
      const ai = new GoogleGenAI({ apiKey });
      
      // If editing or using Flash models, use generateContent with imageConfig
      if (model.includes('flash') || model.includes('gemini-3-pro-image')) {
          const parts: any[] = [{ text: prompt }];
          if (sourceImage) {
              parts.unshift({ inlineData: { mimeType: 'image/png', data: sourceImage } });
          }

          const response = await ai.models.generateContent({
            model: model,
            contents: { parts },
            config: { imageConfig: { aspectRatio: '1:1' } }
          });
          
          let found = false;
          response.candidates?.[0]?.content?.parts?.forEach(part => {
              if (part.inlineData) {
                  setGeneratedImage(`data:${part.inlineData.mimeType};base64,${part.inlineData.data}`);
                  found = true;
              }
          });
          if (!found) throw new Error("No image generated.");

      } else if (model.includes('imagen')) {
           // Fallback for older imagen calls if enabled
           const response = await ai.models.generateImages({
              model: model,
              prompt: prompt,
              config: { numberOfImages: 1, aspectRatio: '1:1', outputMimeType: 'image/jpeg' }
          });
          const b64 = response.generatedImages?.[0]?.image?.imageBytes;
          if (b64) setGeneratedImage(`data:image/jpeg;base64,${b64}`);
          else throw new Error("No image returned.");
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to generate image");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col md:flex-row h-full gap-6">
       <div className="w-full md:w-1/3 flex flex-col space-y-6">
           <div className="bg-card p-6 rounded-xl border border-gray-700 shadow-xl h-full flex flex-col">
               <div className="flex items-center gap-2 mb-6 text-purple-400 border-b border-gray-700 pb-4">
                   <Palette size={24} />
                   <h2 className="text-xl font-bold text-white">Image Studio</h2>
               </div>

               <div className="flex-1 space-y-3">
                   <p className="text-sm text-gray-400 mb-4">Choose a style to generate instantly:</p>

                   <button onClick={() => runTest('photo')} disabled={isLoading} className="w-full group p-4 bg-gray-800 hover:bg-blue-900/20 border border-gray-700 hover:border-blue-500/50 rounded-xl text-left transition-all">
                        <div className="flex items-center gap-3">
                            <div className="bg-blue-500/20 p-2 rounded-lg text-blue-400"><Mountain size={20}/></div>
                            <div>
                                <h3 className="font-bold text-gray-200">Photorealistic</h3>
                                <p className="text-[10px] text-gray-500">Gemini 3 Pro • Landscape</p>
                            </div>
                        </div>
                   </button>

                   <button onClick={() => runTest('character')} disabled={isLoading} className="w-full group p-4 bg-gray-800 hover:bg-purple-900/20 border border-gray-700 hover:border-purple-500/50 rounded-xl text-left transition-all">
                        <div className="flex items-center gap-3">
                            <div className="bg-purple-500/20 p-2 rounded-lg text-purple-400"><User size={20}/></div>
                            <div>
                                <h3 className="font-bold text-gray-200">3D Character</h3>
                                <p className="text-[10px] text-gray-500">Gemini 3 Pro • Stylized</p>
                            </div>
                        </div>
                   </button>

                   <button onClick={() => runTest('icon')} disabled={isLoading} className="w-full group p-4 bg-gray-800 hover:bg-yellow-900/20 border border-gray-700 hover:border-yellow-500/50 rounded-xl text-left transition-all">
                        <div className="flex items-center gap-3">
                            <div className="bg-yellow-500/20 p-2 rounded-lg text-yellow-400"><Zap size={20}/></div>
                            <div>
                                <h3 className="font-bold text-gray-200">Fast Icon</h3>
                                <p className="text-[10px] text-gray-500">Gemini Nano • Vector</p>
                            </div>
                        </div>
                   </button>
                   
                   <button onClick={() => runTest('edit')} disabled={isLoading} className="w-full group p-4 bg-gray-800 hover:bg-red-900/20 border border-gray-700 hover:border-red-500/50 rounded-xl text-left transition-all">
                        <div className="flex items-center gap-3">
                            <div className="bg-red-500/20 p-2 rounded-lg text-red-400"><Edit size={20}/></div>
                            <div>
                                <h3 className="font-bold text-gray-200">Edit Image</h3>
                                <p className="text-[10px] text-gray-500">Gemini Flash • Img2Img</p>
                            </div>
                        </div>
                   </button>
               </div>
           </div>
       </div>

       <div className="flex-1 bg-black/40 rounded-xl border border-gray-700 flex items-center justify-center overflow-hidden relative p-4 flex-col">
           {generatedImage ? (
               <div className="relative group max-w-full max-h-full flex flex-col items-center">
                   <img src={generatedImage} alt="Generated" className="max-w-full max-h-[70vh] rounded shadow-2xl mb-4" />
                   <div className="bg-black/60 backdrop-blur rounded px-4 py-2 text-xs text-gray-300 max-w-lg text-center">
                       {activePrompt}
                   </div>
                   <div className="absolute top-2 right-2 flex gap-2">
                        <button onClick={() => { const a = document.createElement('a'); a.href = generatedImage!; a.download = 'img.jpg'; a.click(); }} className="bg-black/50 p-2 rounded text-white hover:bg-white/20"><Download size={20}/></button>
                   </div>
               </div>
           ) : isLoading ? (
               <div className="flex flex-col items-center gap-4 text-purple-400">
                   <Loader2 className="animate-spin" size={48} />
                   <p className="animate-pulse font-mono">Dreaming...</p>
               </div>
           ) : (
               <div className="text-gray-600 flex flex-col items-center gap-2">
                   <ImageIcon size={48} className="opacity-20"/>
                   <p>Generated artwork will appear here</p>
               </div>
           )}
           {error && <div className="absolute bottom-4 bg-red-900/80 text-white p-3 rounded">{error}</div>}
       </div>
    </div>
  );
};

export default TabImageGen;