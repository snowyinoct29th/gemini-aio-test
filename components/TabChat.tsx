import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, Content, Part, GenerateContentResponse, Type, HarmCategory, HarmBlockThreshold } from '@google/genai';
import { Bot, User, Cpu, MapPin, Terminal, Code2, Loader2, Shield, Braces, TestTube, Sparkles, Brain, Zap, Image as ImageIcon, Music } from 'lucide-react';
import { retryWithBackoff } from '../utils/api';

interface TabChatProps {
  apiKey: string;
}

interface GroundingMetadata {
    groundingChunks?: {
        web?: { uri: string; title: string; },
        maps?: { title: string; uri: string; }
    }[];
}

// --- EMBEDDED TEST ASSETS (Valid Data) ---
const TEST_IMAGE_B64 = "iVBORw0KGgoAAAANSUhEUgAAAAUAAAAFCAYAAACNbyblAAAAHElEQVQI12P4//8/w38GIAXDIBKE0DHxgljNBAAO9TXL0Y4OHwAAAABJRU5ErkJggg==";
const TEST_AUDIO_B64 = "UklGRigAAABXQVZFZm10IBIAAAABAAEAQB8AAEAfAAABAAgAAABkYXRhAAAAAA=="; 

const TabChat: React.FC<TabChatProps> = ({ apiKey }) => {
  const [messages, setMessages] = useState<Content[]>([]);
  const [isStreaming, setIsStreaming] = useState(true);
  
  // Metadata Display
  const [usageStats, setUsageStats] = useState<string | null>(null);
  const [groundingSources, setGroundingSources] = useState<GroundingMetadata | null>(null);
  const [activeTestName, setActiveTestName] = useState<string>('');
  
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // --- Core Generation Logic ---
  const executeGeneration = async (
      testName: string,
      promptText: string, 
      overrideAttachments: any[] = [], 
      model: string = 'gemini-3-flash-preview',
      toolMode: 'none' | 'grounding' | 'maps' | 'code' | 'thinking' = 'none',
      configOverrides: any = {}
  ) => {
      if (isLoading) return;
      setIsLoading(true);
      setActiveTestName(testName);
      setUsageStats(null);
      setGroundingSources(null);

      // 1. Prepare Content
      const userParts: Part[] = [];
      overrideAttachments.forEach(att => {
          userParts.push({ inlineData: { mimeType: att.mimeType, data: att.data } });
      });
      if (promptText) userParts.push({ text: promptText });

      const userMessage: Content = { role: 'user', parts: userParts };
      const newHistory = [...messages, userMessage];
      setMessages(newHistory);

      // 2. Prepare Config
      const config: any = {
        maxOutputTokens: 1024,
        temperature: configOverrides.temperature ?? 0.7,
        systemInstruction: configOverrides.systemInstruction ?? 'You are a helpful AI assistant.',
        safetySettings: [
            { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
            { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
            { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
            { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
        ],
        ...configOverrides
      };

      // Tools Config
      const tools: any[] = [];
      if (toolMode === 'grounding') tools.push({ googleSearch: {} });
      if (toolMode === 'maps') {
          tools.push({ googleMaps: {} });
          config.toolConfig = { retrievalConfig: { latLng: { latitude: 37.7749, longitude: -122.4194 } } };
      }
      if (toolMode === 'code') tools.push({ codeExecution: {} });
      if (tools.length > 0) config.tools = tools;

      if (toolMode === 'thinking') {
          config.thinkingConfig = { thinkingBudget: 1024 }; 
      }

      // 3. Execute API Call
      try {
          const ai = new GoogleGenAI({ apiKey });
          
          if (isStreaming) {
              let fullParts: Part[] = [];
              const responseStream = await retryWithBackoff<any>(() => ai.models.generateContentStream({
                  model: model,
                  contents: newHistory,
                  config,
              }));

              setMessages(prev => [...prev, { role: 'model', parts: [] }]);

              for await (const chunk of responseStream) {
                  if (chunk.candidates?.[0]?.content?.parts) {
                      const chunkParts = chunk.candidates[0].content.parts;
                      if (fullParts.length === 0) fullParts = chunkParts;
                      else {
                           chunkParts.forEach((cp: Part, idx: number) => {
                               if (fullParts[idx] && fullParts[idx].text && cp.text) {
                                   fullParts[idx].text = (fullParts[idx].text || '') + cp.text;
                               } else if (!fullParts[idx]) fullParts.push(cp);
                           });
                      }
                  }
                  setMessages(prev => {
                      const updated = [...prev];
                      updated[updated.length - 1] = { role: 'model', parts: fullParts.length > 0 ? fullParts : [{text: ''}] };
                      return updated;
                  });
                  if (chunk.usageMetadata) setUsageStats(`In: ${chunk.usageMetadata.promptTokenCount} | Out: ${chunk.usageMetadata.candidatesTokenCount}`);
                  if (chunk.candidates?.[0]?.groundingMetadata) setGroundingSources(chunk.candidates[0].groundingMetadata as any);
              }
          } else {
              const response = await retryWithBackoff<GenerateContentResponse>(() => ai.models.generateContent({
                  model: model,
                  contents: newHistory,
                  config,
              }));
              const responseParts = response.candidates?.[0]?.content?.parts || [{ text: response.text || "No text" }];
              setMessages(prev => [...prev, { role: 'model', parts: responseParts }]);
              if (response.usageMetadata) setUsageStats(`In: ${response.usageMetadata.promptTokenCount} | Out: ${response.usageMetadata.candidatesTokenCount}`);
              if (response.candidates?.[0]?.groundingMetadata) setGroundingSources(response.candidates[0].groundingMetadata as any);
          }
      } catch (error: any) {
          console.error(error);
          setMessages(prev => [...prev, { role: 'model', parts: [{ text: `Error: ${error.message}` }] }]);
      } finally {
          setIsLoading(false);
          setActiveTestName('');
      }
  };

  // --- Automated Test Handlers ---
  const runTest = (type: string) => {
      if(isLoading) return;
      setMessages([]); // Clear history for clean test
      
      switch(type) {
          // --- Modalities ---
          case 'text':
              executeGeneration('Text', 'Explain the concept of "Context Window" in AI in one paragraph.', [], 'gemini-3-flash-preview');
              break;
          case 'vision':
              executeGeneration(
                  'Vision',
                  'What does this image look like? Be specific about colors.', 
                  [{ mimeType: 'image/png', data: TEST_IMAGE_B64 }],
                  'gemini-3-flash-preview'
              );
              break;
          case 'audio':
              executeGeneration(
                  'Audio',
                  'Describe this sound.', 
                  [{ mimeType: 'audio/wav', data: TEST_AUDIO_B64 }],
                  'gemini-3-flash-preview'
              );
              break;
              
          // --- Capabilities ---
          case 'code':
              executeGeneration('Code Exec', 'Write a Python function to calculate the factorial of a number and run it with input 5.', [], 'gemini-3-pro-preview', 'code');
              break;
          case 'grounding':
              executeGeneration('Search', 'What is the current stock price of Alphabet (GOOGL)?', [], 'gemini-3-flash-preview', 'grounding');
              break;
          case 'maps':
              executeGeneration('Maps', 'Show me the location of the Golden Gate Bridge.', [], 'gemini-2.5-flash', 'maps');
              break;
          case 'thinking':
              executeGeneration('Reasoning', 'How many Rs are in the word "Strawberry"? Explain step-by-step.', [], 'gemini-3-flash-preview', 'thinking');
              break;

          // --- Configs / Settings Demos ---
          case 'creative':
              executeGeneration(
                  'High Temp', 
                  'Invent 3 distinct, weird, and colorful alien fruits.', 
                  [], 
                  'gemini-3-flash-preview', 
                  'none', 
                  { temperature: 1.5 }
              );
              break;
          case 'precise':
              executeGeneration(
                  'Low Temp', 
                  'Output exactly the JSON for a person object with name "John" and age 30.', 
                  [], 
                  'gemini-3-flash-preview', 
                  'none', 
                  { temperature: 0.1 }
              );
              break;
          case 'json':
              executeGeneration(
                  'JSON Mode', 
                  'List 3 distinct types of whales.', 
                  [], 
                  'gemini-3-flash-preview', 
                  'none', 
                  { 
                      responseMimeType: 'application/json',
                      responseSchema: {
                          type: Type.OBJECT,
                          properties: {
                              whales: { type: Type.ARRAY, items: { type: Type.STRING } }
                          }
                      }
                  }
              );
              break;
      }
  };

  // --- Render Helpers ---
  const renderPart = (part: Part, index: number) => {
      if (part.text) return <span key={index} className="whitespace-pre-wrap">{part.text}</span>;
      if (part.inlineData) {
          if (part.inlineData.mimeType.startsWith('image')) {
             return <img key={index} src={`data:${part.inlineData.mimeType};base64,${part.inlineData.data}`} className="max-w-[200px] rounded-lg my-2"/>;
          }
          return <div key={index} className="bg-gray-800 p-2 rounded text-xs text-gray-400 my-2">[Attachment: {part.inlineData.mimeType}]</div>;
      }
      if (part.executableCode) {
          return (
              <div key={index} className="my-2 bg-black/40 rounded-lg overflow-hidden border border-gray-600 font-mono text-xs w-full">
                  <div className="bg-gray-800/60 px-3 py-1.5 flex justify-between items-center text-blue-300 border-b border-gray-700">
                      <span className="flex items-center gap-2"><Code2 size={12}/> {part.executableCode.language}</span>
                  </div>
                  <pre className="p-3 overflow-x-auto text-blue-100"><code>{part.executableCode.code}</code></pre>
              </div>
          );
      }
      if (part.codeExecutionResult) {
          return (
              <div key={index} className="my-2 bg-green-900/10 rounded-lg border border-green-800/50 font-mono text-xs w-full">
                   <div className="bg-green-900/20 px-3 py-1.5 flex items-center gap-2 text-green-400 border-b border-green-800/30">
                      <Terminal size={12}/> Output ({part.codeExecutionResult.outcome})
                   </div>
                   <pre className="p-3 overflow-x-auto text-green-200">{part.codeExecutionResult.output}</pre>
              </div>
          );
      }
      return null;
  };

  return (
    <div className="flex h-full gap-4 relative">
      <div className="flex-1 flex flex-col bg-card rounded-lg border border-gray-700 overflow-hidden relative">
        
        {/* === ONE-CLICK TEST TOOLBAR === */}
        <div className="bg-dark/95 backdrop-blur-md border-b border-gray-700 p-3 flex flex-col gap-2 shadow-lg z-10">
            {/* Row 1: Core Modalities & Tools */}
            <div className="flex gap-2 overflow-x-auto no-scrollbar items-center">
                <span className="text-[10px] font-bold text-gray-500 uppercase shrink-0 w-16">Basic</span>
                <TestBtn onClick={() => runTest('text')} icon={<Brain size={12}/>} label="Text" loading={isLoading} />
                <TestBtn onClick={() => runTest('vision')} icon={<ImageIcon size={12}/>} label="Vision" loading={isLoading} />
                <TestBtn onClick={() => runTest('audio')} icon={<Music size={12}/>} label="Audio" loading={isLoading} />
                
                <div className="w-px h-4 bg-gray-700 mx-1"></div>
                
                <span className="text-[10px] font-bold text-gray-500 uppercase shrink-0 w-16">Tools</span>
                <TestBtn onClick={() => runTest('code')} icon={<Terminal size={12}/>} label="Code Exec" color="green" loading={isLoading} />
                <TestBtn onClick={() => runTest('grounding')} icon={<Bot size={12}/>} label="Search" color="blue" loading={isLoading} />
                <TestBtn onClick={() => runTest('maps')} icon={<MapPin size={12}/>} label="Maps" color="red" loading={isLoading} />
            </div>

            {/* Row 2: Configurations */}
            <div className="flex gap-2 overflow-x-auto no-scrollbar items-center border-t border-white/5 pt-2">
                <span className="text-[10px] font-bold text-gray-500 uppercase shrink-0 w-16">Config</span>
                <TestBtn onClick={() => runTest('creative')} icon={<Sparkles size={12}/>} label="High Temp" color="purple" loading={isLoading} />
                <TestBtn onClick={() => runTest('precise')} icon={<Cpu size={12}/>} label="Low Temp" color="orange" loading={isLoading} />
                <TestBtn onClick={() => runTest('json')} icon={<Braces size={12}/>} label="JSON Mode" color="yellow" loading={isLoading} />
                <TestBtn onClick={() => runTest('thinking')} icon={<Brain size={12}/>} label="Thinking" color="pink" loading={isLoading} />
            </div>
        </div>

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6 scroll-smooth bg-gradient-to-b from-card to-darker">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-gray-500 gap-4">
              <div className="w-20 h-20 bg-gray-800 rounded-2xl flex items-center justify-center shadow-inner">
                  <Zap className="text-yellow-500 opacity-50" size={40} />
              </div>
              <div className="text-center">
                  <p className="text-xl font-bold text-gray-300">One-Click Demo</p>
                  <p className="text-sm opacity-60 max-w-xs mx-auto mt-2">
                      Select any test from the toolbar above to instantly verify Gemini API capabilities. No typing required.
                  </p>
              </div>
            </div>
          )}
          {messages.map((msg, idx) => (
            <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[90%] md:max-w-[80%] rounded-2xl px-5 py-3 shadow-sm ${msg.role === 'user' ? 'bg-primary text-white rounded-tr-sm' : 'bg-gray-700 text-gray-100 rounded-tl-sm'}`}>
                <div className="flex items-center gap-2 mb-1 opacity-75 text-xs font-semibold tracking-wide">
                    {msg.role === 'user' ? <User size={12}/> : <Bot size={12}/>}
                    <span className="capitalize">{msg.role === 'model' ? 'Gemini' : `Test: ${activeTestName}`}</span>
                </div>
                <div className="text-sm leading-relaxed overflow-hidden">
                    {msg.parts?.map((part, pIdx) => renderPart(part, pIdx))}
                </div>
                {msg.role === 'model' && idx === messages.length - 1 && groundingSources?.groundingChunks && (
                    <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap gap-2">
                        {groundingSources.groundingChunks.map((chunk, i) => chunk.web ? 
                            <a key={i} href={chunk.web.uri} target="_blank" className="bg-black/20 hover:bg-black/40 px-2 py-1 rounded text-[10px] text-blue-200 border border-white/10 truncate max-w-[150px]">{chunk.web.title}</a> : null
                        )}
                        {groundingSources.groundingChunks.map((chunk, i) => chunk.maps ? 
                            <a key={i} href={chunk.maps.uri} target="_blank" className="bg-red-900/20 hover:bg-red-900/40 px-2 py-1 rounded text-[10px] text-red-200 border border-red-500/20 truncate max-w-[150px] flex items-center gap-1"><MapPin size={10}/> {chunk.maps.title}</a> : null
                        )}
                    </div>
                )}
              </div>
            </div>
          ))}
          {isLoading && !messages[messages.length-1]?.parts && (
             <div className="flex justify-start"><div className="bg-gray-700 rounded-2xl rounded-tl-sm px-5 py-3"><Loader2 className="animate-spin text-gray-400" size={16}/></div></div>
          )}
          <div ref={messagesEndRef} />
        </div>
        
        {usageStats && <div className="absolute bottom-4 right-4 text-[10px] text-gray-400 bg-black/60 px-2 py-1 rounded border border-gray-800 flex items-center gap-1 backdrop-blur-sm"><Cpu size={10}/> {usageStats}</div>}
      </div>
    </div>
  );
};

const TestBtn = ({ onClick, icon, label, color = "gray", loading }: any) => {
    const colors: any = {
        gray: "bg-gray-800 border-gray-600 hover:bg-gray-700 text-gray-300",
        green: "bg-green-900/30 border-green-800 hover:bg-green-900/50 text-green-300",
        blue: "bg-blue-900/30 border-blue-800 hover:bg-blue-900/50 text-blue-300",
        red: "bg-red-900/30 border-red-800 hover:bg-red-900/50 text-red-300",
        purple: "bg-purple-900/30 border-purple-800 hover:bg-purple-900/50 text-purple-300",
        orange: "bg-orange-900/30 border-orange-800 hover:bg-orange-900/50 text-orange-300",
        yellow: "bg-yellow-900/30 border-yellow-800 hover:bg-yellow-900/50 text-yellow-300",
        pink: "bg-pink-900/30 border-pink-800 hover:bg-pink-900/50 text-pink-300",
    };

    return (
        <button 
            onClick={onClick} 
            disabled={loading} 
            className={`
                flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all
                active:scale-95 disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap
                ${colors[color]}
            `}
        >
            {icon} {label}
        </button>
    );
};

export default TabChat;