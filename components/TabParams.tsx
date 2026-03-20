import React, { useState } from 'react';
import { GoogleGenAI, HarmCategory, HarmBlockThreshold } from '@google/genai';
import { Sliders, Play, RotateCcw, Shield, Calculator, Loader2 } from 'lucide-react';

interface TabParamsProps {
  apiKey: string;
}

const TabParams: React.FC<TabParamsProps> = ({ apiKey }) => {
  const [params, setParams] = useState({
    temperature: 1.0,
    topP: 0.95,
    topK: 40,
    maxOutputTokens: 1024,
    presencePenalty: 0.0,
    frequencyPenalty: 0.0,
  });
  const [safetyThreshold, setSafetyThreshold] = useState<HarmBlockThreshold>(HarmBlockThreshold.BLOCK_NONE);
  
  const [prompt, setPrompt] = useState('Tell me a creative story about a robot.');
  const [output1, setOutput1] = useState('');
  const [output2, setOutput2] = useState('');
  const [loading, setLoading] = useState(false);
  
  // Token Counting
  const [textToCount, setTextToCount] = useState('');
  const [tokenCount, setTokenCount] = useState<number | null>(null);
  const [counting, setCounting] = useState(false);

  const resetParams = () => {
      setParams({
        temperature: 1.0,
        topP: 0.95,
        topK: 40,
        maxOutputTokens: 1024,
        presencePenalty: 0.0,
        frequencyPenalty: 0.0,
      });
      setSafetyThreshold(HarmBlockThreshold.BLOCK_NONE);
  };

  const updateParam = (key: string, value: number) => {
      setParams(prev => ({ ...prev, [key]: value }));
  };

  const countTokens = async () => {
      if (!textToCount) return;
      setCounting(true);
      try {
          const ai = new GoogleGenAI({ apiKey });
          const resp = await ai.models.countTokens({
              model: 'gemini-3-flash-preview',
              contents: { parts: [{ text: textToCount }] }
          });
          setTokenCount(resp.totalTokens || 0);
      } catch (e) {
          console.error(e);
      } finally {
          setCounting(false);
      }
  };

  const handleGenerate = async (comparisonMode = false) => {
    setLoading(true);
    setOutput1('');
    if(comparisonMode) setOutput2('');

    try {
      const ai = new GoogleGenAI({ apiKey });
      const model = 'gemini-3-flash-preview';
      
      const safetySettings = [
          { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: safetyThreshold },
          { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: safetyThreshold },
          { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: safetyThreshold },
          { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: safetyThreshold },
      ];

      const config = { ...params, safetySettings };
      
      const p1 = ai.models.generateContent({ model, contents: prompt, config });
      let p2;

      if (comparisonMode) {
          const config2 = { ...params, safetySettings, temperature: params.temperature > 1 ? 0.2 : 1.8 }; 
          p2 = ai.models.generateContent({ model, contents: prompt, config: config2 });
      }

      const res1 = await p1;
      setOutput1(res1.text || 'Blocked by safety settings or empty.');

      if (p2) {
          const res2 = await p2;
          setOutput2(res2.text || 'Blocked by safety settings or empty.');
      }

    } catch (e: any) {
        setOutput1("Error: " + e.message);
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="flex flex-col md:flex-row h-full gap-6">
       {/* Controls */}
       <div className="w-full md:w-1/3 flex flex-col gap-6 overflow-y-auto pr-2">
           
           {/* Gen Config */}
           <div className="bg-card p-6 rounded-xl border border-gray-700">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-white font-bold flex items-center gap-2"><Sliders size={20}/> Generation</h3>
                    <button onClick={resetParams} className="text-xs text-gray-400 hover:text-white flex items-center gap-1"><RotateCcw size={12}/> Reset</button>
                </div>
                
                <div className="space-y-4">
                    <div className="space-y-1">
                        <div className="flex justify-between text-xs">
                            <label className="text-gray-300">Temperature</label>
                            <span className="text-primary font-mono">{params.temperature}</span>
                        </div>
                        <input type="range" min="0" max="2" step="0.1" value={params.temperature} onChange={(e) => updateParam('temperature', parseFloat(e.target.value))} className="w-full accent-primary"/>
                    </div>
                    <div className="space-y-1">
                        <div className="flex justify-between text-xs">
                            <label className="text-gray-300">Top P</label>
                            <span className="text-primary font-mono">{params.topP}</span>
                        </div>
                        <input type="range" min="0" max="1" step="0.05" value={params.topP} onChange={(e) => updateParam('topP', parseFloat(e.target.value))} className="w-full accent-primary"/>
                    </div>
                     <div className="space-y-1">
                        <div className="flex justify-between text-xs">
                            <label className="text-gray-300">Max Tokens</label>
                            <span className="text-primary font-mono">{params.maxOutputTokens}</span>
                        </div>
                        <input type="number" value={params.maxOutputTokens} onChange={(e) => updateParam('maxOutputTokens', parseInt(e.target.value))} className="w-full bg-dark border border-gray-600 rounded px-2 py-1 text-white text-xs"/>
                    </div>
                </div>
           </div>

           {/* Safety Config */}
           <div className="bg-card p-6 rounded-xl border border-gray-700">
               <h3 className="text-white font-bold flex items-center gap-2 mb-4"><Shield size={20}/> Safety</h3>
               <div className="space-y-2">
                   <label className="text-xs text-gray-300">Block Threshold</label>
                   <select 
                     value={safetyThreshold} 
                     onChange={(e) => setSafetyThreshold(e.target.value as HarmBlockThreshold)}
                     className="w-full bg-dark border border-gray-600 rounded p-2 text-xs text-white"
                   >
                       <option value={HarmBlockThreshold.BLOCK_NONE}>BLOCK_NONE (Allow All)</option>
                       <option value={HarmBlockThreshold.BLOCK_ONLY_HIGH}>BLOCK_ONLY_HIGH</option>
                       <option value={HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE}>BLOCK_MEDIUM_AND_ABOVE</option>
                       <option value={HarmBlockThreshold.BLOCK_LOW_AND_ABOVE}>BLOCK_LOW_AND_ABOVE</option>
                   </select>
               </div>
           </div>

           {/* Token Counter */}
           <div className="bg-card p-6 rounded-xl border border-gray-700">
               <h3 className="text-white font-bold flex items-center gap-2 mb-4"><Calculator size={20}/> Token Counter</h3>
               <textarea 
                   value={textToCount}
                   onChange={(e) => setTextToCount(e.target.value)}
                   className="w-full bg-dark border border-gray-600 rounded p-2 text-xs text-white h-20 mb-2 resize-none"
                   placeholder="Enter text to count..."
               />
               <div className="flex justify-between items-center">
                   <button onClick={countTokens} disabled={counting} className="bg-gray-700 hover:bg-gray-600 text-white px-3 py-1 rounded text-xs">
                       {counting ? <Loader2 className="animate-spin" size={12}/> : "Count"}
                   </button>
                   <span className="text-sm font-mono text-green-400">
                       {tokenCount !== null ? `${tokenCount} Tokens` : ''}
                   </span>
               </div>
           </div>
       </div>

       {/* Playground */}
       <div className="flex-1 flex flex-col gap-4">
           <div className="bg-card p-4 rounded-xl border border-gray-700">
               <textarea 
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  className="w-full bg-dark border border-gray-600 rounded-lg p-3 text-white h-24 resize-none focus:border-primary outline-none"
                  placeholder="Enter a test prompt..."
               />
               <div className="flex justify-end gap-2 mt-3">
                   <button onClick={() => handleGenerate(false)} disabled={loading} className="bg-primary hover:bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2">
                       <Play size={16}/> Generate
                   </button>
                   <button onClick={() => handleGenerate(true)} disabled={loading} className="bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-2 border border-gray-600">
                       Compare
                   </button>
               </div>
           </div>

           <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 h-full overflow-hidden">
               <div className="bg-card rounded-xl border border-gray-700 p-4 overflow-auto flex flex-col">
                   <span className="text-xs text-gray-500 mb-2 uppercase font-bold">Output 1</span>
                   <div className="whitespace-pre-wrap text-sm text-gray-300">{output1}</div>
               </div>
               {output2 && (
                   <div className="bg-card rounded-xl border border-gray-700 p-4 overflow-auto flex flex-col">
                       <span className="text-xs text-gray-500 mb-2 uppercase font-bold">Output 2</span>
                       <div className="whitespace-pre-wrap text-sm text-gray-300">{output2}</div>
                   </div>
               )}
           </div>
       </div>
    </div>
  );
};

export default TabParams;