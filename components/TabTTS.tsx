import React, { useState } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';
import { Mic, Play, Download, Loader2, BookOpen, Users, Cpu } from 'lucide-react';
import { playRawAudio, base64ToWavBlob } from '../utils/audio';

interface TabTTSProps {
  apiKey: string;
}

const TabTTS: React.FC<TabTTSProps> = ({ apiKey }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [audioData, setAudioData] = useState<string | null>(null);
  const [status, setStatus] = useState('');

  const runTest = async (type: 'story' | 'podcast' | 'tech') => {
    setIsLoading(true);
    setAudioData(null);
    setStatus('Synthesizing speech...');

    try {
      const ai = new GoogleGenAI({ apiKey });
      const config: any = { responseModalities: [Modality.AUDIO] };

      let promptText = "";
      
      if (type === 'story') {
          config.speechConfig = { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } } };
          promptText = "Once upon a time, in a digital kingdom far away, a small pixel dreamed of becoming a high-resolution masterpiece. It traveled through cables and routers, seeking the legendary GPU.";
      } else if (type === 'podcast') {
          promptText = `
            Host: Welcome back to AI Today. I'm joined by Gemini.
            Gemini: Thanks for having me! It's great to be here processing data with you.
            Host: Tell us, what is the future of voice synthesis?
            Gemini: It's becoming more natural, expressive, and capable of handling complex dialogue effortlessly.
          `;
          config.speechConfig = {
              multiSpeakerVoiceConfig: {
                  speakerVoiceConfigs: [
                      { speaker: 'Host', voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
                      { speaker: 'Gemini', voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Fenrir' } } }
                  ]
              }
          };
      } else if (type === 'tech') {
           config.speechConfig = { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } };
           promptText = "System initialized. Diagnostic check complete. All subroutines are functioning within normal parameters. Converting text stream to audio waveform at 24 kilohertz.";
      }

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: { parts: [{ text: promptText }] },
        config
      });

      const base64 = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64) {
          setAudioData(base64);
          await playRawAudio(base64);
          setStatus(`Playing: ${type} demo`);
      }
    } catch (error) {
        console.error("TTS Error:", error);
        setStatus("Error generating speech");
    } finally {
        setIsLoading(false);
    }
  };

  const handleDownload = () => {
      if (audioData) {
          const blob = base64ToWavBlob(audioData);
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `tts-${Date.now()}.wav`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
      }
  };

  return (
    <div className="max-w-4xl mx-auto h-full flex flex-col gap-6 items-center justify-center">
       <div className="bg-card w-full max-w-2xl rounded-xl border border-gray-700 p-8 shadow-2xl">
           <div className="text-center mb-8">
               <div className="w-16 h-16 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Mic size={32} className="text-primary" />
               </div>
               <h2 className="text-2xl font-bold text-white">Speech Studio</h2>
               <p className="text-gray-400 mt-2">Select a scenario to generate high-quality speech instantly.</p>
           </div>

           <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
               <button onClick={() => runTest('story')} disabled={isLoading} className="bg-gray-800 hover:bg-gray-700 border border-gray-600 rounded-xl p-4 flex flex-col items-center gap-3 transition-all hover:scale-105">
                   <BookOpen className="text-purple-400" size={24}/>
                   <span className="font-bold text-sm">Storytelling</span>
                   <span className="text-[10px] text-gray-500">Voice: Puck</span>
               </button>

               <button onClick={() => runTest('podcast')} disabled={isLoading} className="bg-gray-800 hover:bg-gray-700 border border-gray-600 rounded-xl p-4 flex flex-col items-center gap-3 transition-all hover:scale-105">
                   <Users className="text-green-400" size={24}/>
                   <span className="font-bold text-sm">Podcast</span>
                   <span className="text-[10px] text-gray-500">Multi-Speaker</span>
               </button>

               <button onClick={() => runTest('tech')} disabled={isLoading} className="bg-gray-800 hover:bg-gray-700 border border-gray-600 rounded-xl p-4 flex flex-col items-center gap-3 transition-all hover:scale-105">
                   <Cpu className="text-blue-400" size={24}/>
                   <span className="font-bold text-sm">Technical</span>
                   <span className="text-[10px] text-gray-500">Voice: Zephyr</span>
               </button>
           </div>

           <div className="bg-black/30 rounded-lg p-6 min-h-[100px] flex items-center justify-center border border-gray-700 relative">
               {isLoading ? (
                   <div className="flex flex-col items-center gap-2 text-primary animate-pulse">
                       <Loader2 className="animate-spin" size={24}/>
                       <span className="text-sm font-mono">Generating Audio...</span>
                   </div>
               ) : audioData ? (
                   <div className="flex flex-col items-center gap-4 w-full">
                       <div className="flex items-center gap-2 text-green-400">
                           <Play size={20} fill="currentColor"/> 
                           <span className="text-sm font-mono">{status}</span>
                       </div>
                       <div className="h-1 w-full bg-gray-700 rounded overflow-hidden">
                            <div className="h-full bg-green-500 w-1/2 animate-pulse"></div>
                       </div>
                       <button onClick={handleDownload} className="text-xs text-gray-500 hover:text-white flex items-center gap-1">
                           <Download size={12}/> Download WAV
                       </button>
                   </div>
               ) : (
                   <span className="text-gray-600 text-sm italic">Audio output will appear here</span>
               )}
           </div>
       </div>
    </div>
  );
};

export default TabTTS;