import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, Part } from '@google/genai';
import { Mic, Upload, StopCircle, Play, Loader2, FileAudio, AudioLines } from 'lucide-react';
import { fileToBase64, blobToBase64, formatTime } from '../utils/media';

interface TabAudioProps {
  apiKey: string;
}

const TabAudio: React.FC<TabAudioProps> = ({ apiKey }) => {
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [prompt, setPrompt] = useState('Transcribe this audio');
  const [result, setResult] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAudioFile(file);
      setRecordedBlob(null);
      setResult('');
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setRecordedBlob(blob);
        setAudioFile(null);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingTime(0);
      
      timerRef.current = window.setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);

    } catch (err) {
      console.error("Error accessing microphone:", err);
      alert("Could not access microphone.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const processAudio = async () => {
    if ((!audioFile && !recordedBlob) || !prompt) return;

    setIsLoading(true);
    setResult('');

    try {
      const ai = new GoogleGenAI({ apiKey });
      let base64Data = '';
      let mimeType = '';

      if (audioFile) {
        base64Data = (await fileToBase64(audioFile)).split(',')[1];
        mimeType = audioFile.type || 'audio/mp3';
      } else if (recordedBlob) {
        base64Data = (await blobToBase64(recordedBlob)).split(',')[1];
        mimeType = recordedBlob.type || 'audio/webm';
      }

      const parts: Part[] = [
        {
          inlineData: {
            mimeType,
            data: base64Data
          }
        },
        { text: prompt }
      ];

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: { parts }
      });

      setResult(response.text || 'No transcription or analysis generated.');
    } catch (error: any) {
      setResult(`Error: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 h-full">
      <div className="flex flex-col space-y-4">
        {/* Input Area */}
        <div className="bg-card rounded-xl border border-gray-700 p-6 flex flex-col items-center justify-center min-h-[300px] gap-6">
           <div className="flex gap-4 w-full max-w-sm">
                {/* Upload Section */}
                <div className="flex-1 flex flex-col gap-2">
                    <label className={`flex flex-col items-center justify-center h-32 border-2 border-dashed rounded-xl cursor-pointer transition-colors ${audioFile ? 'border-primary bg-primary/10' : 'border-gray-600 hover:border-gray-500'}`}>
                        <Upload size={24} className={audioFile ? 'text-primary' : 'text-gray-400'} />
                        <span className="text-xs text-gray-400 mt-2 font-medium">Upload Audio</span>
                        <input type="file" accept="audio/*" onChange={handleFileUpload} className="hidden" />
                    </label>
                </div>
                
                {/* Record Section */}
                <div className="flex-1 flex flex-col gap-2">
                    <button 
                        onClick={isRecording ? stopRecording : startRecording}
                        className={`h-32 border-2 rounded-xl flex flex-col items-center justify-center transition-all ${isRecording ? 'border-red-500 bg-red-500/10 animate-pulse' : 'border-gray-600 hover:border-gray-500'}`}
                    >
                        {isRecording ? <StopCircle size={24} className="text-red-500"/> : <Mic size={24} className="text-gray-400"/>}
                        <span className="text-xs text-gray-400 mt-2 font-medium">{isRecording ? formatTime(recordingTime) : "Record Mic"}</span>
                    </button>
                </div>
           </div>

           {(audioFile || recordedBlob) && (
               <div className="w-full max-w-sm bg-dark p-4 rounded-lg border border-gray-600 flex items-center gap-3">
                   <div className="w-10 h-10 bg-gray-700 rounded-full flex items-center justify-center text-primary">
                       <FileAudio size={20} />
                   </div>
                   <div className="flex-1 overflow-hidden">
                       <p className="text-sm font-medium text-white truncate">
                           {audioFile ? audioFile.name : `Recorded Audio (${formatTime(recordingTime)})`}
                       </p>
                       <p className="text-xs text-gray-500 uppercase">
                           {audioFile ? audioFile.type : recordedBlob?.type}
                       </p>
                   </div>
                   <AudioLines className="text-gray-500 animate-pulse" size={20} />
               </div>
           )}
        </div>

        {/* Prompt Input */}
        <div className="bg-card p-4 rounded-xl border border-gray-700">
            <label className="text-xs text-gray-400 font-bold uppercase mb-2 block">Prompt</label>
            <div className="flex gap-2">
                <input
                    type="text"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    className="flex-1 bg-dark border border-gray-600 rounded-lg px-4 py-2 text-white focus:border-primary outline-none"
                    onKeyDown={(e) => e.key === 'Enter' && processAudio()}
                />
                <button
                    onClick={processAudio}
                    disabled={isLoading || (!audioFile && !recordedBlob)}
                    className="bg-primary hover:bg-blue-600 disabled:opacity-50 text-white p-3 rounded-lg transition-all"
                >
                    {isLoading ? <Loader2 className="animate-spin" size={20} /> : <Play size={20} />}
                </button>
            </div>
            
            <div className="mt-3 flex gap-2 overflow-x-auto pb-2 scrollbar-thin">
                {["Transcribe this audio", "Summarize the conversation", "Detect language", "Identify emotions"].map(p => (
                    <button key={p} onClick={() => setPrompt(p)} className="text-xs bg-gray-700 hover:bg-gray-600 text-gray-200 px-3 py-1 rounded-full whitespace-nowrap transition-colors">
                        {p}
                    </button>
                ))}
            </div>
        </div>
      </div>

      {/* Output */}
      <div className="bg-card rounded-xl border border-gray-700 p-6 flex flex-col h-full overflow-hidden">
        <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <span className="w-2 h-6 bg-purple-500 rounded-full"></span>
            Analysis Result
        </h3>
        <div className="flex-1 bg-dark rounded-lg p-4 overflow-y-auto font-mono text-sm leading-relaxed text-gray-300">
            {isLoading ? (
                <div className="flex flex-col items-center justify-center h-full text-gray-500 gap-3">
                    <Loader2 className="animate-spin text-purple-500" size={32} />
                    <p>Listening and analyzing...</p>
                </div>
            ) : result ? (
                <div className="whitespace-pre-wrap">{result}</div>
            ) : (
                <div className="h-full flex items-center justify-center text-gray-600 italic">
                    Transcription/Analysis will appear here...
                </div>
            )}
        </div>
      </div>
    </div>
  );
};

export default TabAudio;