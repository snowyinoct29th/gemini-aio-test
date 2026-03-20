import React, { useState, useEffect } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Archive, Plus, Trash2, Clock, Play, Loader2, AlertTriangle, FileText, RefreshCw, Database, Lock, Cpu, CheckCircle } from 'lucide-react';

interface TabCacheProps {
  apiKey: string;
}

// Prefixing with 'models/' is generally required for the Caching API.
const CACHE_MODELS = [
    { id: 'models/gemini-2.5-flash', name: 'Gemini 2.5 Flash' }
];

const TabCache: React.FC<TabCacheProps> = ({ apiKey }) => {
  const [caches, setCaches] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);
  
  // Create Form State
  const [selectedModel, setSelectedModel] = useState(CACHE_MODELS[0].id);
  const [displayName, setDisplayName] = useState('');
  const [systemInstruction, setSystemInstruction] = useState('You are an expert on the provided material.');
  const [content, setContent] = useState('');
  const [ttlMinutes, setTtlMinutes] = useState(5);

  // Test State
  const [testingCache, setTestingCache] = useState<string | null>(null);
  const [testPrompt, setTestPrompt] = useState('');
  const [testResult, setTestResult] = useState('');

  useEffect(() => {
    listCaches();
  }, []);

  const listCaches = async () => {
    setLoading(true);
    setError(null);
    setPermissionDenied(false);
    try {
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.caches.list({});
      
      const cacheList = [];
      for await (const cache of response) {
          cacheList.push(cache);
      }
      setCaches(cacheList);
    } catch (err: any) {
      console.error("List Cache Error", err);
      const msg = err.message || JSON.stringify(err);
      if (msg.includes('403') || msg.includes('PERMISSION_DENIED')) {
          setPermissionDenied(true);
      } else {
          setError("Failed to list caches: " + msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const createCache = async () => {
    if (!content.trim() || !displayName.trim()) return;
    
    // 1. Length Check
    if (content.length < 3500) {
        setError("Content is too short. Context Caching requires at least 1024 tokens (approx. 4000 characters). Please use the 'Fill Mock Data' button.");
        return;
    }

    setCreating(true);
    setError(null);
    
    try {
      const ai = new GoogleGenAI({ apiKey });
      const ttlSeconds = ttlMinutes * 60;

      // 2. Pre-flight Token Check (Optional but helpful for debugging)
      // This confirms the model can actually see tokens in this text.
      try {
          const countRes = await ai.models.countTokens({
              model: selectedModel,
              contents: [{ parts: [{ text: content }] }]
          });
          console.log(`Pre-flight token count for ${selectedModel}: ${countRes.totalTokens}`);
          if (countRes.totalTokens && countRes.totalTokens < 1000) {
               // Soft warning, API might reject, but we proceed to let API decide
               console.warn("Token count might be too low:", countRes.totalTokens);
          }
      } catch (tokenErr) {
          console.warn("Could not pre-count tokens (ignoring):", tokenErr);
      }

      // 3. Construct Payload
      // IMPORTANT: Explicitly include role: 'user' and ensure model has 'models/' prefix
      const createConfig: any = {
          model: selectedModel, 
          displayName: displayName,
          contents: [{ 
              role: 'user', 
              parts: [{ text: content }] 
          }],
          ttl: `${ttlSeconds}s`
      };

      if (systemInstruction.trim()) {
          createConfig.systemInstruction = { parts: [{ text: systemInstruction }] };
      }

      console.log("Creating cache...", createConfig);
      await ai.caches.create(createConfig);

      setDisplayName('');
      setContent('');
      await listCaches();
    } catch (err: any) {
        console.error("Create Cache Error", err);
        const msg = err.message || JSON.stringify(err);
        
        if (msg.includes("total_token_count=0")) {
             setError(`Error: The API calculated 0 tokens. This often happens if the model '${selectedModel}' is not fully supported for Caching in this region/proxy, or if the payload format is rejected.`);
        } else if (msg.includes("too small")) {
             setError("Error: Content is too small (<1024 tokens). Please paste more text.");
        } else if (msg.includes('404')) {
             setError(`Error: Model '${selectedModel}' not found. Please try a different model.`);
        } else if (msg.includes('403')) {
            setError("Permission Denied: Your API Key cannot create caches.");
            setPermissionDenied(true);
        } else {
            setError(`Create Failed: ${msg}`);
        }
    } finally {
        setCreating(false);
    }
  };

  const deleteCache = async (name: string) => {
      if(!confirm("Delete this cache?")) return;
      try {
          const ai = new GoogleGenAI({ apiKey });
          await ai.caches.delete({ name });
          setCaches(prev => prev.filter(c => c.name !== name));
          if(testingCache === name) setTestingCache(null);
      } catch(err: any) {
          alert("Failed to delete: " + err.message);
      }
  };

  const testCache = async (cacheName: string, cacheModel: string) => {
      if (!testPrompt.trim()) return;
      setTestResult('Generating...');
      try {
          const ai = new GoogleGenAI({ apiKey });
          
          const response = await ai.models.generateContent({
              model: cacheModel, 
              contents: testPrompt,
              config: {
                  cachedContent: cacheName
              }
          });
          
          setTestResult(response.text || "No text returned");
      } catch (err: any) {
          setTestResult(`Error: ${err.message}`);
      }
  };

  const fillMockData = () => {
      const baseText = "Gemini is a multimodal AI model from Google. Context Caching allows you to pre-load information to save tokens. ";
      setContent(baseText.repeat(450)); // ~45k chars > 10k tokens, definitely enough
      setDisplayName("Mock Large Data");
      setError(null);
  };

  return (
    <div className="flex flex-col md:flex-row h-full gap-6">
      {/* List Section */}
      <div className="w-full md:w-1/2 flex flex-col gap-6">
         <div className="bg-card p-6 rounded-xl border border-gray-700 shadow-lg flex flex-col h-full">
             <div className="flex items-center justify-between mb-4">
                 <h2 className="text-xl font-bold text-white flex items-center gap-2">
                     <Archive className="text-orange-400"/> Active Caches
                 </h2>
                 <button onClick={listCaches} className="p-2 bg-gray-700 hover:bg-gray-600 rounded text-white">
                     <RefreshCw size={16} className={loading ? 'animate-spin' : ''}/>
                 </button>
             </div>

             {permissionDenied && (
                 <div className="bg-red-900/10 border border-red-500/30 p-4 rounded-lg flex flex-col gap-2 mb-4">
                     <div className="flex items-center gap-2 text-red-300 font-bold">
                         <Lock size={18}/> Access Restricted
                     </div>
                     <p className="text-xs text-red-200/80">
                         Your API Key does not have permission to use Context Caching (Beta).
                         This feature typically requires a paid tier or specific project configuration.
                     </p>
                 </div>
             )}

             {error && !permissionDenied && (
                 <div className="bg-red-900/20 border border-red-500/50 p-3 rounded mb-4 text-xs text-red-200 flex items-start gap-2">
                     <AlertTriangle size={16} className="shrink-0 mt-0.5"/>
                     <div className="break-all">{error}</div>
                 </div>
             )}

             <div className="flex-1 overflow-y-auto space-y-3 pr-2">
                 {caches.length === 0 && !loading && !permissionDenied && (
                     <div className="text-center text-gray-500 py-10">
                         No active context caches found.
                     </div>
                 )}
                 {caches.map(cache => (
                     <div key={cache.name} className={`bg-dark border rounded-lg p-4 transition-all ${testingCache === cache.name ? 'border-orange-500 bg-orange-900/10' : 'border-gray-700 hover:border-gray-500'}`}>
                         <div className="flex justify-between items-start mb-2">
                             <div>
                                 <h3 className="font-bold text-white text-sm">{cache.displayName || 'Untitled Cache'}</h3>
                                 <p className="text-[10px] text-gray-500 font-mono truncate max-w-[200px]">{cache.name}</p>
                             </div>
                             <div className="flex items-center gap-2">
                                 <button 
                                   onClick={() => { setTestingCache(cache.name); setTestResult(''); }}
                                   className="p-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded"
                                   title="Test Cache"
                                 >
                                     <Play size={14}/>
                                 </button>
                                 <button 
                                   onClick={() => deleteCache(cache.name)}
                                   className="p-1.5 bg-red-900/30 hover:bg-red-900/50 text-red-400 rounded"
                                   title="Delete"
                                 >
                                     <Trash2 size={14}/>
                                 </button>
                             </div>
                         </div>
                         <div className="flex items-center gap-4 text-xs text-gray-400">
                             <span className="flex items-center gap-1"><FileText size={12}/> {cache.model}</span>
                             <span className="flex items-center gap-1"><Clock size={12}/> Exp: {new Date(cache.expireTime).toLocaleTimeString()}</span>
                         </div>
                     </div>
                 ))}
             </div>
         </div>
      </div>

      {/* Action Section */}
      <div className="w-full md:w-1/2 flex flex-col gap-6">
          {testingCache ? (
               <div className="bg-card p-6 rounded-xl border border-gray-700 shadow-xl flex-1 flex flex-col animate-in slide-in-from-right-4">
                   <div className="flex justify-between items-center mb-4">
                       <h3 className="font-bold text-white flex items-center gap-2">
                           <Play size={18} className="text-blue-400"/> Test Cache
                       </h3>
                       <button onClick={() => setTestingCache(null)} className="text-xs text-gray-400 hover:text-white">Close</button>
                   </div>
                   <div className="bg-blue-900/20 border border-blue-900/50 p-2 rounded mb-4 text-xs text-blue-200">
                       Using context: <span className="font-mono font-bold">{testingCache}</span>
                   </div>
                   <div className="flex gap-2 mb-4">
                       <input 
                         value={testPrompt}
                         onChange={(e) => setTestPrompt(e.target.value)}
                         className="flex-1 bg-dark border border-gray-600 rounded px-3 py-2 text-white outline-none focus:border-blue-400"
                         placeholder="Ask something about the cached content..."
                         onKeyDown={(e) => {
                             const cache = caches.find(c => c.name === testingCache);
                             if (e.key === 'Enter' && cache) testCache(testingCache, cache.model);
                         }}
                       />
                       <button 
                         onClick={() => {
                             const cache = caches.find(c => c.name === testingCache);
                             if (cache) testCache(testingCache, cache.model);
                         }} 
                         className="bg-blue-600 hover:bg-blue-500 text-white px-4 rounded font-bold"
                       >
                           Run
                       </button>
                   </div>
                   <div className="flex-1 bg-dark border border-gray-700 rounded p-4 overflow-auto text-sm text-gray-300 whitespace-pre-wrap">
                       {testResult || <span className="text-gray-600 italic">Result will appear here...</span>}
                   </div>
               </div>
          ) : (
               <div className={`bg-card p-6 rounded-xl border border-gray-700 shadow-xl flex-1 overflow-auto ${permissionDenied ? 'opacity-50 pointer-events-none' : ''}`}>
                    <h3 className="font-bold text-white flex items-center gap-2 mb-6">
                        <Plus size={20} className="text-green-400"/> Create New Cache
                    </h3>
                    <div className="space-y-4">
                        <div>
                            <label className="text-xs text-gray-400 font-bold uppercase mb-1 block">Display Name</label>
                            <input 
                              value={displayName}
                              onChange={(e) => setDisplayName(e.target.value)}
                              className="w-full bg-dark border border-gray-600 rounded p-2 text-white focus:border-green-400 outline-none"
                              placeholder="e.g. Employee Handbook"
                            />
                        </div>

                        <div>
                            <label className="text-xs text-gray-400 font-bold uppercase mb-1 block">Model</label>
                            <div className="flex items-center gap-2 bg-dark border border-gray-600 rounded p-1">
                                <Cpu size={16} className="ml-2 text-gray-400"/>
                                <select 
                                    value={selectedModel}
                                    onChange={(e) => setSelectedModel(e.target.value)}
                                    className="flex-1 bg-transparent text-white p-1 text-sm outline-none cursor-pointer"
                                >
                                    {CACHE_MODELS.map(m => (
                                        <option key={m.id} value={m.id} className="bg-dark">{m.name}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className="text-xs text-gray-400 font-bold uppercase mb-1 block">System Instructions (Optional)</label>
                            <input 
                              value={systemInstruction}
                              onChange={(e) => setSystemInstruction(e.target.value)}
                              className="w-full bg-dark border border-gray-600 rounded p-2 text-white focus:border-green-400 outline-none"
                            />
                        </div>
                        <div>
                            <label className="text-xs text-gray-400 font-bold uppercase mb-1 block">TTL (Minutes)</label>
                            <input 
                              type="number"
                              min="1"
                              value={ttlMinutes}
                              onChange={(e) => setTtlMinutes(parseInt(e.target.value))}
                              className="w-full bg-dark border border-gray-600 rounded p-2 text-white focus:border-green-400 outline-none"
                            />
                        </div>
                        <div className="flex-1 flex flex-col">
                            <div className="flex justify-between items-center mb-1">
                                <label className="text-xs text-gray-400 font-bold uppercase">Content (Tokens to cache)</label>
                                <div className="flex items-center gap-2">
                                    <span className={`text-[10px] font-mono ${content.length < 4000 ? 'text-orange-400' : 'text-green-400'}`}>
                                        {content.length} chars
                                    </span>
                                    <button onClick={fillMockData} className="text-[10px] text-blue-400 hover:text-blue-300 flex items-center gap-1 border border-blue-500/30 px-2 py-0.5 rounded">
                                        <Database size={10}/> Fill Mock Data
                                    </button>
                                </div>
                            </div>
                            <textarea 
                              value={content}
                              onChange={(e) => setContent(e.target.value)}
                              className="w-full h-40 bg-dark border border-gray-600 rounded p-2 text-white focus:border-green-400 outline-none resize-none"
                              placeholder="Paste long text content here (must be > 1024 tokens / ~4000 chars)..."
                            />
                            <p className="text-[10px] text-gray-500 mt-1">
                                Note: Minimum 1024 tokens (~4000 chars) required. <br/>
                                <span className={content.length < 4000 ? "text-orange-400" : "text-green-500"}>
                                    Current estimated tokens: ~{Math.floor(content.length / 4)}
                                </span>
                            </p>
                        </div>
                        <button 
                          onClick={createCache}
                          disabled={creating || !displayName || permissionDenied}
                          className="w-full bg-green-600 hover:bg-green-500 text-white py-3 rounded-lg font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            {creating ? <Loader2 className="animate-spin"/> : <Archive size={18}/>}
                            Create Context Cache
                        </button>
                    </div>
               </div>
          )}
      </div>
    </div>
  );
};

export default TabCache;