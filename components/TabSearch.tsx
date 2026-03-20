import React, { useState } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Search, Database, ArrowRight, Loader2, Play, BarChart2, AlertCircle } from 'lucide-react';

interface TabSearchProps {
  apiKey: string;
}

const PRESET_CORPUS = [
    "The sky appears blue to the human eye because the short waves of blue light are scattered more than the other colors.",
    "Mars is known as the Red Planet due to the iron oxide prevalent on its surface.",
    "Photosynthesis is the process used by plants to convert light energy into chemical energy.",
    "The Great Wall of China is the longest wall in the world, an awe-inspiring feat of ancient defensive architecture."
];

const PRESET_QUERY = "Why is the sky blue?";

const TabSearch: React.FC<TabSearchProps> = ({ apiKey }) => {
  const [results, setResults] = useState<{text: string, score: number, vectorPreview: string}[]>([]);
  const [queryVectorPreview, setQueryVectorPreview] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [executed, setExecuted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Cosine Similarity Calculation (Robust against empty vectors)
  const cosineSimilarity = (vecA: number[], vecB: number[]) => {
      if (!vecA || !vecB || vecA.length === 0 || vecB.length === 0) return 0;
      if (vecA.length !== vecB.length) return 0;

      let dotProduct = 0;
      let magA = 0;
      let magB = 0;
      for (let i = 0; i < vecA.length; i++) {
          dotProduct += vecA[i] * vecB[i];
          magA += vecA[i] * vecA[i];
          magB += vecB[i] * vecB[i];
      }
      
      // Prevent divide by zero (NaN)
      if (magA === 0 || magB === 0) return 0;

      return dotProduct / (Math.sqrt(magA) * Math.sqrt(magB));
  };

  const runDemo = async () => {
    setLoading(true);
    setExecuted(true);
    setErrorMsg(null);
    setResults([]);
    setQueryVectorPreview("");

    try {
      const ai = new GoogleGenAI({ apiKey });
      const model = 'text-embedding-004';

      // 1. Embed Query
      // Passing contents as a simple string is often more compatible
      const queryRes = await ai.models.embedContent({ 
          model, 
          contents: PRESET_QUERY 
      });
      
      // Handle potential response variations
      const queryVec = (queryRes as any).embedding?.values || (queryRes as any).embeddings?.[0]?.values || [];
      
      if (queryVec.length > 0) {
          setQueryVectorPreview(`[${queryVec.slice(0, 5).map((n:number) => n.toFixed(3)).join(', ')}...] (${queryVec.length} dims)`);
      } else {
          console.error("Empty embedding response:", queryRes);
          throw new Error("API returned empty embedding for query. Check console for response.");
      }

      // 2. Embed Corpus (Sequential to avoid rate limits if any, though parallel is usually fine)
      const corpusResults = [];
      for (const text of PRESET_CORPUS) {
          try {
              const res = await ai.models.embedContent({ 
                  model, 
                  contents: text 
              });
              const vec = (res as any).embedding?.values || (res as any).embeddings?.[0]?.values || [];
              corpusResults.push({
                  text,
                  vec,
                  score: cosineSimilarity(queryVec, vec)
              });
          } catch (e) {
              console.error("Failed to embed item:", text, e);
              corpusResults.push({ text, vec: [], score: 0 });
          }
      }

      // 3. Sort by similarity score
      corpusResults.sort((a, b) => b.score - a.score);
      
      setResults(corpusResults.map(r => ({
          text: r.text,
          score: r.score,
          vectorPreview: r.vec.length > 0 
            ? `[${r.vec.slice(0, 5).map((n:number) => n.toFixed(3)).join(', ')}...]`
            : `[Error/Empty]`
      })));

    } catch (error: any) {
        console.error(error);
        setErrorMsg(error.message || "Unknown error occurred");
        setQueryVectorPreview(`Error: ${error.message}`);
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full gap-6">
        {/* Top Controls */}
        <div className="bg-card p-6 rounded-xl border border-gray-700 shadow-lg shrink-0">
             <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                 <div>
                     <h2 className="text-xl font-bold text-white flex items-center gap-2">
                         <Database className="text-blue-400"/> Semantic Search Demo
                     </h2>
                     <p className="text-sm text-gray-400 mt-1">
                         Visualizes how Gemini uses Embeddings (vectors) to find meaning relationships.
                     </p>
                 </div>
                 <button 
                    onClick={runDemo} 
                    disabled={loading}
                    className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-3 transition-transform active:scale-95 disabled:opacity-50"
                 >
                     {loading ? <Loader2 className="animate-spin"/> : <Play size={20} fill="currentColor"/>}
                     Run Embedding Test
                 </button>
             </div>
        </div>

        {/* Visualization Area */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-6 min-h-0">
             
             {/* Left: Inputs */}
             <div className="bg-dark/50 rounded-xl border border-gray-700 p-6 flex flex-col gap-6 overflow-y-auto">
                 <div>
                     <span className="text-xs font-bold text-blue-400 uppercase tracking-wider mb-2 block">1. The Query</span>
                     <div className="bg-blue-900/20 border border-blue-500/30 p-4 rounded-lg text-xl text-white font-serif italic">
                         "{PRESET_QUERY}"
                     </div>
                     {queryVectorPreview && (
                         <div className={`mt-2 font-mono text-[10px] break-all bg-black/20 p-2 rounded ${queryVectorPreview.startsWith('Error') ? 'text-red-400' : 'text-blue-300'}`}>
                             Vector: {queryVectorPreview}
                         </div>
                     )}
                 </div>

                 <div>
                     <span className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 block">2. Knowledge Corpus</span>
                     <div className="space-y-2">
                         {PRESET_CORPUS.map((text, i) => (
                             <div key={i} className="bg-card p-3 rounded border border-gray-700 text-sm text-gray-300">
                                 {text}
                             </div>
                         ))}
                     </div>
                 </div>
             </div>

             {/* Right: Results */}
             <div className="bg-card rounded-xl border border-gray-700 p-6 flex flex-col relative overflow-hidden">
                 <h3 className="text-sm font-bold text-green-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                     <BarChart2 size={16}/> Ranked Results (Cosine Similarity)
                 </h3>
                 
                 {errorMsg && (
                    <div className="mb-4 bg-red-900/20 border border-red-500/50 p-3 rounded-lg flex items-center gap-2 text-red-200 text-sm">
                        <AlertCircle size={16}/> {errorMsg}
                    </div>
                 )}

                 <div className="flex-1 overflow-y-auto space-y-4">
                     {!executed ? (
                         <div className="h-full flex flex-col items-center justify-center text-gray-600 opacity-50">
                             <Search size={48} className="mb-4"/>
                             <p>Run the demo to calculate vectors</p>
                         </div>
                     ) : (
                         results.map((res, idx) => (
                             <div key={idx} className="relative bg-dark p-4 rounded-lg border border-gray-700 overflow-hidden group">
                                 {/* Progress Bar Background */}
                                 <div 
                                    className={`absolute left-0 top-0 bottom-0 opacity-10 transition-all duration-1000 ${idx === 0 ? 'bg-green-500' : 'bg-gray-500'}`}
                                    style={{ width: `${Math.max(0, res.score * 100)}%` }}
                                 />
                                 
                                 <div className="relative flex justify-between items-start gap-4">
                                     <div className="flex-1">
                                         <p className={`text-sm ${idx === 0 ? 'text-white font-medium' : 'text-gray-400'}`}>
                                             {res.text}
                                         </p>
                                         <p className="text-[10px] font-mono text-gray-600 mt-1">
                                             Vec: {res.vectorPreview}
                                         </p>
                                     </div>
                                     <div className="text-right">
                                         <div className={`text-xl font-bold ${idx === 0 ? 'text-green-400' : 'text-gray-500'}`}>
                                             {(res.score * 100).toFixed(1)}%
                                         </div>
                                         <div className="text-[10px] text-gray-600 uppercase font-bold">Match</div>
                                     </div>
                                 </div>
                             </div>
                         ))
                     )}
                 </div>
             </div>
        </div>
    </div>
  );
};

export default TabSearch;