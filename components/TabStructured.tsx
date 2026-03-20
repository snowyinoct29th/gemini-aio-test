import React, { useState } from 'react';
import { GoogleGenAI, Type, Schema } from '@google/genai';
import { FileJson, Braces, PlayCircle, Loader2, Copy, Check } from 'lucide-react';

interface TabStructuredProps {
  apiKey: string;
}

const SCHEMA_TEMPLATES = {
  'recipe': {
    type: Type.OBJECT,
    properties: {
      name: { type: Type.STRING },
      ingredients: { 
        type: Type.ARRAY, 
        items: { 
            type: Type.OBJECT,
            properties: { item: {type: Type.STRING}, amount: {type: Type.STRING} }
        } 
      },
      steps: { type: Type.ARRAY, items: { type: Type.STRING } },
      prep_time_minutes: { type: Type.INTEGER },
      difficulty: { type: Type.STRING, enum: ["easy", "medium", "hard"] }
    },
    required: ['name', 'ingredients', 'steps']
  },
  'product_review': {
    type: Type.OBJECT,
    properties: {
        product: { type: Type.STRING },
        rating: { type: Type.NUMBER },
        pros: { type: Type.ARRAY, items: { type: Type.STRING } },
        cons: { type: Type.ARRAY, items: { type: Type.STRING } },
        summary: { type: Type.STRING }
    }
  },
  'person_info': {
    type: Type.OBJECT,
    properties: {
        name: { type: Type.STRING },
        age: { type: Type.INTEGER },
        occupation: { type: Type.STRING },
        skills: { type: Type.ARRAY, items: { type: Type.STRING } }
    }
  },
  'event': {
    type: Type.OBJECT,
    properties: {
        title: { type: Type.STRING },
        date: { type: Type.STRING },
        location: { type: Type.STRING },
        attendees: { type: Type.INTEGER },
        description: { type: Type.STRING }
    }
  }
};

const TabStructured: React.FC<TabStructuredProps> = ({ apiKey }) => {
  const [activeSchema, setActiveSchema] = useState<string>('recipe');
  const [prompt, setPrompt] = useState('Chocolate chip cookies');
  const [output, setOutput] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    setLoading(true);
    setOutput(null);

    try {
      const ai = new GoogleGenAI({ apiKey });
      const schema = SCHEMA_TEMPLATES[activeSchema as keyof typeof SCHEMA_TEMPLATES] as Schema;
      
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: schema,
        },
      });

      const text = response.text || "{}";
      try {
        const json = JSON.parse(text);
        setOutput(json);
      } catch (e) {
        setOutput({ error: "Failed to parse JSON", raw: text });
      }

    } catch (err: any) {
        setOutput({ error: err.message });
    } finally {
        setLoading(false);
    }
  };

  const copyToClipboard = () => {
      if (output) {
          navigator.clipboard.writeText(JSON.stringify(output, null, 2));
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
      }
  };

  return (
    <div className="flex flex-col md:flex-row h-full gap-6">
      <div className="w-full md:w-1/3 flex flex-col space-y-6">
        <div className="bg-card p-5 rounded-xl border border-gray-700">
           <h3 className="text-white font-semibold flex items-center gap-2 mb-4">
               <Braces size={20} className="text-secondary" />
               Configuration
           </h3>
           
           <div className="space-y-4">
               <div>
                   <label className="text-xs text-gray-400 block mb-1">Select Schema Template</label>
                   <select 
                     value={activeSchema}
                     onChange={(e) => setActiveSchema(e.target.value)}
                     className="w-full bg-dark border border-gray-600 rounded p-2 text-white outline-none focus:border-secondary"
                   >
                       {Object.keys(SCHEMA_TEMPLATES).map(key => (
                           <option key={key} value={key}>{key.replace('_', ' ').toUpperCase()}</option>
                       ))}
                   </select>
               </div>
               
               <div>
                   <label className="text-xs text-gray-400 block mb-1">Prompt / Input</label>
                   <textarea 
                     value={prompt}
                     onChange={(e) => setPrompt(e.target.value)}
                     className="w-full h-32 bg-dark border border-gray-600 rounded p-2 text-white outline-none focus:border-secondary resize-none"
                     placeholder="Describe what you want to generate..."
                   />
               </div>

               <button 
                 onClick={handleGenerate}
                 disabled={loading}
                 className="w-full bg-secondary hover:bg-emerald-600 text-white font-medium py-2 rounded transition-colors flex items-center justify-center gap-2"
               >
                   {loading ? <Loader2 className="animate-spin" size={18}/> : <PlayCircle size={18}/>}
                   Generate Structured Data
               </button>
           </div>
        </div>
        
        <div className="bg-card p-5 rounded-xl border border-gray-700 flex-1 overflow-hidden flex flex-col">
            <h4 className="text-xs text-gray-400 uppercase font-bold mb-2">Active Schema</h4>
            <div className="flex-1 bg-dark rounded p-3 overflow-auto">
                <pre className="text-xs text-gray-300 font-mono">
                    {JSON.stringify(SCHEMA_TEMPLATES[activeSchema as keyof typeof SCHEMA_TEMPLATES], null, 2)}
                </pre>
            </div>
        </div>
      </div>

      <div className="flex-1 bg-card rounded-xl border border-gray-700 p-6 flex flex-col overflow-hidden relative">
         <div className="flex justify-between items-center mb-4">
            <h3 className="text-white font-semibold flex items-center gap-2">
                <FileJson size={20} className="text-blue-400" />
                JSON Output
            </h3>
            {output && (
                <button onClick={copyToClipboard} className="text-gray-400 hover:text-white flex items-center gap-1 text-xs">
                    {copied ? <Check size={14}/> : <Copy size={14}/>} {copied ? "Copied" : "Copy JSON"}
                </button>
            )}
         </div>
         
         <div className="flex-1 bg-[#0d1117] rounded-lg border border-gray-800 p-4 overflow-auto font-mono text-sm relative">
             {loading ? (
                 <div className="absolute inset-0 flex items-center justify-center text-gray-500">
                     <Loader2 className="animate-spin mb-2" size={30} />
                 </div>
             ) : output ? (
                 <pre className="text-green-400">{JSON.stringify(output, null, 2)}</pre>
             ) : (
                 <div className="text-gray-600 italic">Generated JSON will appear here...</div>
             )}
         </div>
      </div>
    </div>
  );
};

export default TabStructured;
