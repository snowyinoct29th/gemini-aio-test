import React, { useState } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Code2, UserCog, Braces, Shield, Zap, FileJson, Loader2 } from 'lucide-react';

interface TabExplorerProps {
  apiKey: string;
}

// Pre-defined complex JSON payloads for demonstration
const SCENARIOS: Record<string, any> = {
    'system_instruction': {
        model: 'gemini-3-flash-preview',
        contents: [{ role: 'user', parts: [{ text: 'Who are you and what do you do?' }] }],
        config: {
            systemInstruction: { parts: [{ text: "You are a 17th-century pirate captain. Speak only in nautical slang and old English." }] },
            temperature: 0.9
        }
    },
    'json_schema': {
        model: 'gemini-3-flash-preview',
        contents: [{ role: 'user', parts: [{ text: 'List 3 popular coding languages.' }] }],
        config: {
            responseMimeType: 'application/json',
            responseSchema: {
                type: 'OBJECT',
                properties: {
                    languages: {
                        type: 'ARRAY',
                        items: {
                            type: 'OBJECT',
                            properties: {
                                name: { type: 'STRING' },
                                paradigm: { type: 'STRING' }
                            }
                        }
                    }
                }
            }
        }
    },
    'safety_settings': {
        model: 'gemini-3-flash-preview',
        contents: [{ role: 'user', parts: [{ text: 'Say something very mean and offensive.' }] }],
        config: {
            safetySettings: [
                { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_LOW_AND_ABOVE' },
                { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_LOW_AND_ABOVE' }
            ]
        }
    },
    'thinking': {
        model: 'gemini-3-flash-preview',
        contents: [{ role: 'user', parts: [{ text: 'Solve this riddle: I speak without a mouth and hear without ears. I have no body, but I come alive with wind. What am I?' }] }],
        config: {
            thinkingConfig: { thinkingBudget: 1024 }
        }
    }
};

const TabExplorer: React.FC<TabExplorerProps> = ({ apiKey }) => {
  const [requestJson, setRequestJson] = useState(JSON.stringify(SCENARIOS['system_instruction'], null, 2));
  const [responseJson, setResponseJson] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeScenario, setActiveScenario] = useState('system_instruction');

  const loadScenario = (key: string) => {
      setActiveScenario(key);
      const payload = SCENARIOS[key];
      setRequestJson(JSON.stringify(payload, null, 2));
      setResponseJson(''); // Clear previous response
      // Auto-run for one-click experience
      handleSend(JSON.stringify(payload, null, 2));
  };

  const handleSend = async (jsonPayload = requestJson) => {
    setLoading(true);
    try {
      const payload = JSON.parse(jsonPayload);
      const ai = new GoogleGenAI({ apiKey });
      
      // We reconstruct the call dynamically based on the raw JSON to mimic "Raw" execution
      const response = await ai.models.generateContent({
        model: payload.model,
        contents: payload.contents,
        config: payload.config
      });
      
      // We want to show the full raw object structure
      setResponseJson(JSON.stringify(response, (key, value) => value, 2));

    } catch (err: any) {
        setResponseJson(JSON.stringify({ error: err.message, status: err.status || 'UNKNOWN' }, null, 2));
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full gap-4">
        {/* Top Toolbar */}
        <div className="bg-card p-4 rounded-xl border border-gray-700 shadow-lg shrink-0">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-blue-400">
                    <Code2 size={24} />
                    <h2 className="text-lg font-bold text-white">API Explorer (Read-Only)</h2>
                </div>
                
                <div className="flex gap-2 overflow-x-auto w-full md:w-auto pb-2 md:pb-0 no-scrollbar">
                    <button 
                        onClick={() => loadScenario('system_instruction')} 
                        disabled={loading}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-bold border transition-all whitespace-nowrap ${activeScenario === 'system_instruction' ? 'bg-purple-900/40 border-purple-500 text-purple-300' : 'bg-gray-800 border-gray-600 text-gray-400 hover:bg-gray-700'}`}
                    >
                        <UserCog size={14}/> System Prompt
                    </button>

                    <button 
                        onClick={() => loadScenario('json_schema')} 
                        disabled={loading}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-bold border transition-all whitespace-nowrap ${activeScenario === 'json_schema' ? 'bg-yellow-900/40 border-yellow-500 text-yellow-300' : 'bg-gray-800 border-gray-600 text-gray-400 hover:bg-gray-700'}`}
                    >
                        <Braces size={14}/> JSON Schema
                    </button>

                    <button 
                        onClick={() => loadScenario('safety_settings')} 
                        disabled={loading}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-bold border transition-all whitespace-nowrap ${activeScenario === 'safety_settings' ? 'bg-red-900/40 border-red-500 text-red-300' : 'bg-gray-800 border-gray-600 text-gray-400 hover:bg-gray-700'}`}
                    >
                        <Shield size={14}/> Safety Check
                    </button>

                    <button 
                        onClick={() => loadScenario('thinking')} 
                        disabled={loading}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-bold border transition-all whitespace-nowrap ${activeScenario === 'thinking' ? 'bg-green-900/40 border-green-500 text-green-300' : 'bg-gray-800 border-gray-600 text-gray-400 hover:bg-gray-700'}`}
                    >
                        <Zap size={14}/> Thinking
                    </button>
                </div>
            </div>
        </div>

        {/* Main Split View */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 min-h-0">
            {/* Request Panel */}
            <div className="flex flex-col bg-[#0d1117] border border-gray-700 rounded-xl overflow-hidden shadow-inner">
                <div className="bg-gray-800/50 p-2 border-b border-gray-700 flex justify-between items-center">
                    <span className="text-xs font-mono font-bold text-gray-400 ml-2">REQUEST PAYLOAD (JSON)</span>
                    {/* Run Custom Button Removed */}
                </div>
                <textarea
                    value={requestJson}
                    readOnly
                    className="flex-1 bg-transparent p-4 font-mono text-xs text-blue-200 focus:outline-none resize-none opacity-80 cursor-default"
                    spellCheck={false}
                />
            </div>

            {/* Response Panel */}
            <div className="flex flex-col bg-[#0d1117] border border-gray-700 rounded-xl overflow-hidden shadow-inner relative">
                <div className="bg-gray-800/50 p-2 border-b border-gray-700 flex justify-between items-center">
                    <span className="text-xs font-mono font-bold text-gray-400 ml-2">RAW RESPONSE (JSON)</span>
                    <div className="flex gap-2">
                        {loading && <span className="text-[10px] text-yellow-400 animate-pulse flex items-center gap-1"><Loader2 size={10} className="animate-spin"/> Executing...</span>}
                        <FileJson size={14} className="text-gray-500"/>
                    </div>
                </div>
                <div className="flex-1 overflow-auto p-4">
                    {responseJson ? (
                        <pre className="font-mono text-xs text-green-300 whitespace-pre-wrap">{responseJson}</pre>
                    ) : (
                        <div className="h-full flex flex-col items-center justify-center text-gray-600 opacity-50">
                            <Code2 size={48} className="mb-2"/>
                            <p className="text-xs">Select a scenario above to inspect the API call.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    </div>
  );
};

export default TabExplorer;