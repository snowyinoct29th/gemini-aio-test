import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, Type, FunctionDeclaration, Content, Part } from '@google/genai';
import { Play, Wrench, ArrowRight, CheckCircle, Terminal, Settings, Zap, Home, CloudSun, ShoppingCart, Loader2 } from 'lucide-react';

interface TabToolsProps {
  apiKey: string;
}

// --- MOCK TOOLS LOGIC ---
const TOOLS_LOGIC: Record<string, (args: any) => any> = {
  get_weather: ({ location }) => ({ location, temperature: 24, condition: 'Sunny', humidity: '45%' }),
  control_smart_home: ({ device, action }) => ({ device, action, status: 'SUCCESS', timestamp: new Date().toISOString() }),
  stock_price: ({ symbol }) => ({ symbol, price: 145.32, currency: 'USD', change: '+1.2%' }),
};

// --- TOOL DEFINITIONS ---
const TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "get_weather",
    description: "Get current weather info",
    parameters: {
      type: Type.OBJECT,
      properties: { location: { type: Type.STRING } },
      required: ["location"]
    }
  },
  {
    name: "control_smart_home",
    description: "Control smart home devices",
    parameters: {
      type: Type.OBJECT,
      properties: { 
          device: { type: Type.STRING, enum: ['lights', 'thermostat', 'door_lock'] },
          action: { type: Type.STRING, enum: ['on', 'off', 'lock', 'unlock'] }
      },
      required: ["device", "action"]
    }
  },
  {
    name: "stock_price",
    description: "Get real-time stock price",
    parameters: {
      type: Type.OBJECT,
      properties: { symbol: { type: Type.STRING } },
      required: ["symbol"]
    }
  }
];

interface LogStep {
    type: 'user' | 'model' | 'tool_call' | 'tool_result';
    content: string;
    data?: any;
}

const TabTools: React.FC<TabToolsProps> = ({ apiKey }) => {
  const [logs, setLogs] = useState<LogStep[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const runScenario = async (scenario: 'weather' | 'home' | 'stock') => {
      if (isRunning) return;
      setIsRunning(true);
      setLogs([]);

      let prompt = "";
      if (scenario === 'weather') prompt = "Should I wear a raincoat in Tokyo today?";
      if (scenario === 'home') prompt = "It's too dark in here, turn on the lights.";
      if (scenario === 'stock') prompt = "How is Google's stock doing right now?";

      // 1. User Turn
      setLogs(prev => [...prev, { type: 'user', content: prompt }]);
      const history: Content[] = [{ role: 'user', parts: [{ text: prompt }] }];

      try {
          const ai = new GoogleGenAI({ apiKey });
          
          // 2. Initial Model Call (Thinking & Tool Selection)
          const result1 = await ai.models.generateContent({
              model: 'gemini-3-flash-preview',
              contents: history,
              config: { tools: [{ functionDeclarations: TOOL_DECLARATIONS }] }
          });

          const calls = result1.candidates?.[0]?.content?.parts?.filter(p => p.functionCall).map(p => p.functionCall);
          
          // Log Model Response (if any text before tool call)
          const textPart = result1.candidates?.[0]?.content?.parts?.find(p => p.text);
          if (textPart?.text) {
              setLogs(prev => [...prev, { type: 'model', content: textPart.text }]);
          }

          if (calls && calls.length > 0) {
               // 3. Handle Tool Calls
               const functionResponses = [];
               history.push(result1.candidates![0].content); // Add model's turn to history

               for (const call of calls) {
                   if (!call || !call.name) continue;
                   
                   setLogs(prev => [...prev, { 
                       type: 'tool_call', 
                       content: `Invoking: ${call.name}`, 
                       data: call.args 
                   }]);

                   // Execute Local Logic
                   const fn = TOOLS_LOGIC[call.name];
                   const result = fn ? fn(call.args) : { error: 'Unknown tool' };

                   setLogs(prev => [...prev, { 
                       type: 'tool_result', 
                       content: `Output from ${call.name}`, 
                       data: result 
                   }]);

                   functionResponses.push({
                       functionResponse: {
                           name: call.name,
                           response: { result },
                           id: call.id
                       }
                   });
               }

               // 4. Send Results Back
               const result2 = await ai.models.generateContent({
                   model: 'gemini-3-flash-preview',
                   contents: [...history, { role: 'tool', parts: functionResponses }],
                   config: { tools: [{ functionDeclarations: TOOL_DECLARATIONS }] }
               });

               setLogs(prev => [...prev, { type: 'model', content: result2.text || "Action completed." }]);
          } else {
               setLogs(prev => [...prev, { type: 'model', content: result1.text || "No tool needed." }]);
          }

      } catch (e: any) {
          setLogs(prev => [...prev, { type: 'model', content: `Error: ${e.message}` }]);
      } finally {
          setIsRunning(false);
      }
  };

  return (
    <div className="flex flex-col md:flex-row h-full gap-6">
       {/* Sidebar Controls */}
       <div className="w-full md:w-1/3 flex flex-col gap-4">
           <div className="bg-card p-6 rounded-xl border border-gray-700 shadow-xl">
               <div className="flex items-center gap-2 mb-6 text-yellow-400 border-b border-gray-700 pb-4">
                   <Wrench size={24} />
                   <h2 className="text-xl font-bold text-white">Function Calling</h2>
               </div>
               
               <p className="text-sm text-gray-400 mb-6">
                   Gemini can detect when to use tools and structure the arguments. Select a scenario to automate the "Call-Execute-Response" loop.
               </p>

               <div className="space-y-3">
                   <button onClick={() => runScenario('weather')} disabled={isRunning} className="w-full group p-4 bg-gray-800 hover:bg-blue-900/20 border border-gray-700 hover:border-blue-500/50 rounded-xl text-left transition-all flex items-center gap-4">
                        <div className="bg-blue-500/20 p-2 rounded-lg text-blue-400"><CloudSun size={20}/></div>
                        <div>
                            <h3 className="font-bold text-gray-200">Weather Check</h3>
                            <p className="text-[10px] text-gray-500">get_weather(location)</p>
                        </div>
                        <Play size={16} className="ml-auto opacity-0 group-hover:opacity-100 transition-opacity text-blue-400"/>
                   </button>

                   <button onClick={() => runScenario('home')} disabled={isRunning} className="w-full group p-4 bg-gray-800 hover:bg-yellow-900/20 border border-gray-700 hover:border-yellow-500/50 rounded-xl text-left transition-all flex items-center gap-4">
                        <div className="bg-yellow-500/20 p-2 rounded-lg text-yellow-400"><Home size={20}/></div>
                        <div>
                            <h3 className="font-bold text-gray-200">Smart Home</h3>
                            <p className="text-[10px] text-gray-500">control_home(device, action)</p>
                        </div>
                        <Play size={16} className="ml-auto opacity-0 group-hover:opacity-100 transition-opacity text-yellow-400"/>
                   </button>

                   <button onClick={() => runScenario('stock')} disabled={isRunning} className="w-full group p-4 bg-gray-800 hover:bg-green-900/20 border border-gray-700 hover:border-green-500/50 rounded-xl text-left transition-all flex items-center gap-4">
                        <div className="bg-green-500/20 p-2 rounded-lg text-green-400"><ShoppingCart size={20}/></div>
                        <div>
                            <h3 className="font-bold text-gray-200">Stock Market</h3>
                            <p className="text-[10px] text-gray-500">stock_price(symbol)</p>
                        </div>
                        <Play size={16} className="ml-auto opacity-0 group-hover:opacity-100 transition-opacity text-green-400"/>
                   </button>
               </div>
           </div>
       </div>

       {/* Execution Log */}
       <div className="flex-1 bg-black/40 rounded-xl border border-gray-700 flex flex-col overflow-hidden relative">
           <div className="bg-gray-800/50 p-4 border-b border-gray-700 flex justify-between items-center">
               <span className="text-xs font-mono font-bold text-gray-400 uppercase">Execution Trace</span>
               {isRunning && <span className="text-xs text-yellow-400 animate-pulse flex items-center gap-1"><Loader2 size={12} className="animate-spin"/> Processing...</span>}
           </div>

           <div className="flex-1 overflow-y-auto p-6 space-y-6">
               {logs.length === 0 && !isRunning && (
                   <div className="h-full flex flex-col items-center justify-center text-gray-600 opacity-50">
                       <Zap size={48} className="mb-4"/>
                       <p>Select a scenario to visualize the loop</p>
                   </div>
               )}

               {logs.map((log, idx) => (
                   <div key={idx} className="animate-in slide-in-from-bottom-2 duration-300">
                       {/* USER */}
                       {log.type === 'user' && (
                           <div className="flex justify-end mb-4">
                               <div className="bg-primary text-white px-4 py-2 rounded-2xl rounded-tr-none text-sm font-medium shadow-lg max-w-[80%]">
                                   {log.content}
                               </div>
                           </div>
                       )}

                       {/* MODEL */}
                       {log.type === 'model' && (
                           <div className="flex justify-start mb-4">
                               <div className="bg-gray-700 text-gray-100 px-4 py-2 rounded-2xl rounded-tl-none text-sm shadow-lg max-w-[80%]">
                                   {log.content}
                               </div>
                           </div>
                       )}

                       {/* TOOL CALL */}
                       {log.type === 'tool_call' && (
                           <div className="w-full flex justify-center my-4">
                               <div className="w-full max-w-md bg-yellow-900/10 border border-yellow-600/30 rounded-lg p-3 relative">
                                   <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-yellow-600/20 border border-yellow-600/50 text-yellow-400 text-[10px] px-2 py-0.5 rounded-full uppercase font-bold tracking-wider flex items-center gap-1">
                                       <Terminal size={10}/> Tool Request
                                   </div>
                                   <div className="text-yellow-200 text-sm font-mono mt-2 text-center">
                                       {log.content}
                                   </div>
                                   <div className="text-xs text-yellow-500/70 font-mono text-center mt-1">
                                       Args: {JSON.stringify(log.data)}
                                   </div>
                               </div>
                           </div>
                       )}

                       {/* TOOL RESULT */}
                       {log.type === 'tool_result' && (
                           <div className="w-full flex justify-center my-4">
                               <div className="w-full max-w-md bg-green-900/10 border border-green-600/30 rounded-lg p-3 relative">
                                   <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-green-600/20 border border-green-600/50 text-green-400 text-[10px] px-2 py-0.5 rounded-full uppercase font-bold tracking-wider flex items-center gap-1">
                                       <CheckCircle size={10}/> Tool Output
                                   </div>
                                   <div className="text-green-200 text-xs font-mono mt-2 overflow-x-auto">
                                       <pre>{JSON.stringify(log.data, null, 2)}</pre>
                                   </div>
                               </div>
                           </div>
                       )}
                   </div>
               ))}
               <div ref={scrollRef} />
           </div>
       </div>
    </div>
  );
};

export default TabTools;