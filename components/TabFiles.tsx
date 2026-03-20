import React, { useState } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Loader2, Play, FlaskConical, Zap, CheckCircle, XCircle } from 'lucide-react';

interface TabFilesProps {
  apiKey: string;
}

interface LogStep {
    msg: string;
    status: 'pending' | 'success' | 'error';
    detail?: string;
}

const TabFiles: React.FC<TabFilesProps> = ({ apiKey }) => {
  // Auto Cycle State
  const [cycleLogs, setCycleLogs] = useState<LogStep[]>([]);
  const [cycleRunning, setCycleRunning] = useState(false);
  const [cycleResult, setCycleResult] = useState<string | null>(null);

  const addLog = (msg: string, status: 'pending' | 'success' | 'error' = 'pending', detail?: string) => {
      setCycleLogs(prev => [...prev, { msg, status, detail }]);
  };

  const updateLastLog = (status: 'success' | 'error', detail?: string) => {
      setCycleLogs(prev => {
          const newLogs = [...prev];
          if (newLogs.length > 0) {
              newLogs[newLogs.length - 1] = { ...newLogs[newLogs.length - 1], status, detail };
          }
          return newLogs;
      });
  };

  const runFullLifecycleDemo = async () => {
      setCycleRunning(true);
      setCycleLogs([]);
      setCycleResult(null);
      
      const ai = new GoogleGenAI({ apiKey });
      let uploadedFile: any = null;

      try {
          // 1. GENERATE
          addLog("Generating sample sales data (CSV)...");
          await new Promise(r => setTimeout(r, 500)); // Visual pause
          const csvContent = `Date,Product,Region,Units Sold,Revenue
2024-01-01,Quantum Laptop,North,50,50000
2024-01-02,Holo-Phone,South,120,96000
2024-01-03,Neuro-Tablet,East,30,15000
2024-01-04,Quantum Laptop,West,45,45000
2024-01-05,VR Headset,North,80,24000
2024-01-06,Holo-Phone,East,90,72000`;
          const blob = new Blob([csvContent], { type: 'text/csv' });
          const file = new File([blob], `auto_test_${Date.now()}.csv`, { type: 'text/csv' });
          updateLastLog('success', 'Created CSV in memory');

          // 2. UPLOAD
          addLog("Uploading to Gemini API...");
          const uploadResult = await ai.files.upload({
            file: file,
            config: { displayName: "Auto-Test Sales Data" }
          });
          
          // Robust check for file metadata in response
          if (uploadResult.file) {
              uploadedFile = uploadResult.file;
          } else if (uploadResult.name && uploadResult.uri) {
              uploadedFile = uploadResult;
          } else {
             throw new Error("Upload response missing file metadata.");
          }
          
          updateLastLog('success', `Uploaded: ${uploadedFile.name}`);

          // 3. WAIT FOR PROCESSING
          addLog("Waiting for file processing...");
          let attempts = 0;
          while (uploadedFile.state === 'PROCESSING' && attempts < 10) {
              await new Promise(r => setTimeout(r, 2000));
              const getResult = await ai.files.get({ name: uploadedFile.name });
              if (getResult) {
                  uploadedFile = getResult;
              }
              attempts++;
          }
          
          if (uploadedFile.state === 'FAILED') throw new Error("File processing failed on server.");
          updateLastLog('success', 'File is ACTIVE');

          // 4. ANALYZE
          addLog("Sending prompt to Gemini 3 Flash...");
          const response = await ai.models.generateContent({
              model: 'gemini-3-flash-preview',
              contents: {
                  parts: [
                      { fileData: { fileUri: uploadedFile.uri, mimeType: uploadedFile.mimeType } },
                      { text: "Analyze this data. What is the total revenue and the best selling product?" }
                  ]
              }
          });
          setCycleResult(response.text || "No response text.");
          updateLastLog('success', 'Analysis complete');

          // 5. DELETE
          addLog("Cleaning up (Deleting file)...");
          await ai.files.delete({ name: uploadedFile.name });
          updateLastLog('success', 'File deleted successfully');

      } catch (err: any) {
          console.error(err);
          const errMsg = err.message || "Unknown error";
          updateLastLog('error', errMsg);
          
          // Try to clean up even if analysis failed
          if (uploadedFile?.name) {
              try {
                  await ai.files.delete({ name: uploadedFile.name });
                  addLog("Cleanup successful (fallback)", 'success');
              } catch (e) { console.error("Cleanup failed", e); }
          }
      } finally {
          setCycleRunning(false);
      }
  };

  return (
    <div className="h-full flex flex-col items-center justify-center p-4 md:p-12">
      <div className="w-full max-w-3xl flex flex-col gap-6">
          <div className="bg-card p-8 rounded-xl border border-gray-700 shadow-2xl flex flex-col h-full">
              <div className="mb-8 text-center">
                  <h2 className="text-3xl font-bold text-white flex items-center justify-center gap-3 mb-3">
                     <Zap className="text-yellow-400" size={32} /> Auto-Test Cycle
                  </h2>
                  <p className="text-gray-400 max-w-lg mx-auto">
                     Demonstrates the full Gemini File API capabilities in one click: 
                     Generating data, Uploading, Context Analysis, and Cleanup.
                  </p>
              </div>

              <div className="flex justify-center mb-8">
                <button 
                    onClick={runFullLifecycleDemo}
                    disabled={cycleRunning}
                    className="bg-yellow-600 hover:bg-yellow-500 text-white py-4 px-12 rounded-xl font-bold text-lg flex items-center gap-3 transition-all active:scale-95 disabled:opacity-50 disabled:scale-100 shadow-lg hover:shadow-yellow-900/50"
                >
                    {cycleRunning ? <Loader2 className="animate-spin" size={24}/> : <Play fill="currentColor" size={24}/>}
                    {cycleRunning ? "Running Cycle..." : "Start Full Cycle Test"}
                </button>
              </div>

              <div className="flex-1 bg-black/40 rounded-xl p-6 border border-gray-700 font-mono text-sm space-y-4 min-h-[300px] overflow-y-auto shadow-inner">
                  {cycleLogs.length === 0 && !cycleRunning && (
                      <div className="h-full flex flex-col items-center justify-center text-gray-600 italic opacity-50">
                          <Zap size={48} className="mb-4"/>
                          <p>Ready to start...</p>
                      </div>
                  )}
                  
                  {cycleLogs.map((step, idx) => (
                      <div key={idx} className="flex gap-4 animate-in slide-in-from-left-2 duration-300">
                          <div className="mt-0.5 shrink-0">
                              {step.status === 'pending' && <Loader2 size={16} className="animate-spin text-blue-400"/>}
                              {step.status === 'success' && <CheckCircle size={16} className="text-green-500"/>}
                              {step.status === 'error' && <XCircle size={16} className="text-red-500"/>}
                          </div>
                          <div>
                              <div className={`font-medium ${step.status === 'error' ? 'text-red-400' : 'text-gray-200'}`}>{step.msg}</div>
                              {step.detail && <div className="text-gray-500 mt-1 pl-2 border-l-2 border-gray-800 text-xs">{step.detail}</div>}
                          </div>
                      </div>
                  ))}

                  {cycleResult && (
                      <div className="mt-6 pt-6 border-t border-gray-700 animate-in fade-in slide-in-from-bottom-4">
                          <div className="text-yellow-400 font-bold mb-3 flex items-center gap-2 text-base"><FlaskConical size={16}/> Analysis Result:</div>
                          <div className="text-green-300 whitespace-pre-wrap bg-green-900/10 p-4 rounded-lg border border-green-900/30">
                              {cycleResult}
                          </div>
                      </div>
                  )}
              </div>
          </div>
      </div>
    </div>
  );
};

export default TabFiles;