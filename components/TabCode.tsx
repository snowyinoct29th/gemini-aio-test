import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, Part, GenerateContentResponse } from '@google/genai';
import { Terminal, Play, Loader2, Code2, Trash2 } from 'lucide-react';
import { retryWithBackoff } from '../utils/api';

interface TabCodeProps {
  apiKey: string;
}

const TabCode: React.FC<TabCodeProps> = ({ apiKey }) => {
  const [history, setHistory] = useState<Part[]>([]);
  const [prompt, setPrompt] = useState('Calculate the first 20 Fibonacci numbers');
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history]);

  const runCode = async () => {
    if (!prompt.trim() || isLoading) return;

    setIsLoading(true);
    // Add user prompt to history state for display
    const newHistory = [...history, { text: prompt }];
    setHistory(newHistory);
    setPrompt('');

    try {
      const ai = new GoogleGenAI({ apiKey });
      
      const response = await retryWithBackoff<GenerateContentResponse>(() => ai.models.generateContent({
        model: 'gemini-3-pro-preview', // Pro model is better for code
        contents: { parts: newHistory },
        config: {
            tools: [{ codeExecution: {} }]
        }
      }));

      if (response.candidates && response.candidates[0].content && response.candidates[0].content.parts) {
          const parts = response.candidates[0].content.parts;
          setHistory(prev => [...prev, ...parts]);
      } else {
          setHistory(prev => [...prev, { text: response.text || "No response." }]);
      }

    } catch (error: any) {
      setHistory(prev => [...prev, { text: `Error: ${error.message}` }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-dark rounded-xl border border-gray-700 overflow-hidden font-mono">
      <div className="bg-card p-4 border-b border-gray-700 flex justify-between items-center">
        <div className="flex items-center gap-2 text-green-400">
            <Terminal size={20} />
            <h2 className="font-bold">Python Execution Sandbox</h2>
        </div>
        <button 
          onClick={() => setHistory([])} 
          className="text-xs text-gray-500 hover:text-red-400 flex items-center gap-1"
        >
            <Trash2 size={14} /> Clear Console
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm bg-[#0d1117]">
          {history.length === 0 && (
              <div className="text-gray-500 text-center mt-20">
                  <Code2 size={48} className="mx-auto mb-4 opacity-20" />
                  <p>Ask Gemini to write and execute Python code.</p>
                  <p className="text-xs mt-2 opacity-60">"Calculate pi to 50 decimal places"</p>
                  <p className="text-xs opacity-60">"Generate a list of prime numbers"</p>
              </div>
          )}

          {history.map((part, idx) => {
              if (part.text) {
                  return (
                      <div key={idx} className="whitespace-pre-wrap text-gray-300 border-l-2 border-gray-700 pl-3 py-1">
                          {part.text}
                      </div>
                  );
              }
              if (part.executableCode) {
                  return (
                      <div key={idx} className="bg-black/30 rounded border border-gray-800 my-2">
                          <div className="bg-gray-800/50 px-3 py-1 text-xs text-gray-400 flex justify-between">
                              <span>Python</span>
                              <span>{part.executableCode.language}</span>
                          </div>
                          <pre className="p-3 overflow-x-auto text-blue-300">
                              <code>{part.executableCode.code}</code>
                          </pre>
                      </div>
                  );
              }
              if (part.codeExecutionResult) {
                  return (
                      <div key={idx} className="bg-green-900/10 border border-green-900/30 rounded p-3 my-2 text-green-300">
                          <div className="text-[10px] uppercase font-bold opacity-70 mb-1">Execution Output</div>
                          <pre className="whitespace-pre-wrap overflow-x-auto">
                              {part.codeExecutionResult.output}
                          </pre>
                      </div>
                  );
              }
              return null;
          })}
          
          {isLoading && (
              <div className="flex items-center gap-2 text-gray-500 animate-pulse">
                  <Loader2 className="animate-spin" size={16} /> Executing...
              </div>
          )}
          <div ref={scrollRef} />
      </div>

      <div className="p-4 bg-card border-t border-gray-700">
          <div className="flex gap-2">
              <span className="text-green-500 font-bold py-3 pl-2">{'>'}</span>
              <input 
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && runCode()}
                  className="flex-1 bg-transparent border-none outline-none text-white font-mono placeholder-gray-600"
                  placeholder="Enter python task..."
                  disabled={isLoading}
              />
              <button 
                  onClick={runCode}
                  disabled={isLoading}
                  className="text-green-500 hover:text-green-400 disabled:opacity-50"
              >
                  <Play size={20} fill="currentColor"/>
              </button>
          </div>
      </div>
    </div>
  );
};

export default TabCode;