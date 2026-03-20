import React, { useState, useEffect } from 'react';
import { MessageSquare, Radio, FolderOpen, Search, Film, Terminal, Palette, Mic, Archive, Code } from 'lucide-react';
import TabChat from './components/TabChat';
import TabLive from './components/TabLive';
import TabVeo from './components/TabVeo';
import TabFiles from './components/TabFiles';
import TabSearch from './components/TabSearch';
import TabImageGen from './components/TabImageGen';
import TabTTS from './components/TabTTS';
import TabExplorer from './components/TabExplorer';
import TabCache from './components/TabCache';
import { Tab } from './types';

const API_KEY = process.env.API_KEY || '';

// Consolidated Tab List
const TABS = [
  { id: Tab.CHAT, label: 'Universal Chat', icon: MessageSquare }, // Renamed from "Universal Chat & Auto-Test"
  { id: Tab.LIVE, label: 'Gemini Live', icon: Radio },
  { id: Tab.VEO, label: 'Veo Video', icon: Film },
  { id: Tab.IMAGE_GEN, label: 'Imagen 3 / Nano', icon: Palette },
  { id: Tab.TTS, label: 'Speech (TTS)', icon: Mic },
  { id: Tab.FILES, label: 'File API', icon: FolderOpen },
  { id: Tab.SEARCH, label: 'Embeddings / RAG', icon: Search },
  { id: Tab.CACHE, label: 'Context Caching', icon: Archive },
  { id: Tab.EXPLORER, label: 'Raw Explorer', icon: Code },
];

function App() {
  const [activeTab, setActiveTab] = useState<Tab>(() => {
    // Default to Chat if no saved state
    return (localStorage.getItem('activeTab') as Tab) || Tab.CHAT;
  });

  useEffect(() => {
    localStorage.setItem('activeTab', activeTab);
  }, [activeTab]);

  const renderContent = () => {
    if (!API_KEY) {
      return (
        <div className="flex flex-col items-center justify-center h-full text-center p-8">
            <div className="bg-red-500/10 text-red-400 p-6 rounded-xl border border-red-500/50 max-w-md">
                <h2 className="text-xl font-bold mb-2">API Key Missing</h2>
                <p>Please ensure the application is running in an environment where <code>process.env.API_KEY</code> is available.</p>
            </div>
        </div>
      );
    }

    switch (activeTab) {
      case Tab.CHAT: return <TabChat apiKey={API_KEY} />;
      case Tab.LIVE: return <TabLive apiKey={API_KEY} />;
      case Tab.VEO: return <TabVeo apiKey={API_KEY} />;
      case Tab.FILES: return <TabFiles apiKey={API_KEY} />;
      case Tab.SEARCH: return <TabSearch apiKey={API_KEY} />;
      case Tab.IMAGE_GEN: return <TabImageGen apiKey={API_KEY} />;
      case Tab.TTS: return <TabTTS apiKey={API_KEY} />;
      case Tab.EXPLORER: return <TabExplorer apiKey={API_KEY} />;
      case Tab.CACHE: return <TabCache apiKey={API_KEY} />;
      default: return <TabChat apiKey={API_KEY} />;
    }
  };

  return (
    <div className="flex h-screen bg-darker text-gray-100 overflow-hidden font-sans">
      <aside className="w-64 bg-dark border-r border-gray-800 flex flex-col hidden md:flex">
        <div className="p-6 flex items-center gap-3 border-b border-gray-800">
            <div className="w-8 h-8 bg-gradient-to-br from-primary to-purple-600 rounded-lg flex items-center justify-center shadow-lg shadow-blue-900/50">
                <Terminal size={18} className="text-white" fill="currentColor" />
            </div>
            <h1 className="font-bold text-lg tracking-tight">Gemini Showcase</h1>
        </div>
        
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto scrollbar-thin">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 group ${
                  isActive 
                    ? 'bg-primary/10 text-primary border border-primary/20' 
                    : 'text-gray-400 hover:bg-gray-800 hover:text-white'
                }`}
              >
                <Icon size={18} className={isActive ? 'text-primary' : 'text-gray-500 group-hover:text-white'} />
                <span className="font-medium text-sm">{tab.label}</span>
                {isActive && <div className="ml-auto w-1.5 h-1.5 bg-primary rounded-full shadow-[0_0_8px_rgba(59,130,246,0.8)]" />}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Mobile Nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-dark border-t border-gray-800 flex justify-around p-2 z-50 overflow-x-auto">
        {TABS.map((tab) => {
            const Icon = tab.icon;
            return (
                <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`p-2 rounded-lg flex flex-col items-center gap-1 min-w-[60px] ${activeTab === tab.id ? 'text-primary' : 'text-gray-500'}`}
                >
                    <Icon size={20} />
                    <span className="text-[9px]">{tab.label}</span>
                </button>
            )
        })}
      </nav>

      <main className="flex-1 flex flex-col h-full overflow-hidden relative">
        <header className="md:hidden bg-dark border-b border-gray-800 p-4 flex items-center justify-between">
             <div className="flex items-center gap-2">
                 <Terminal className="text-primary" size={20} />
                 <span className="font-bold">Gemini Showcase</span>
             </div>
        </header>

        <div className="flex-1 overflow-hidden p-4 md:p-6 lg:p-8 max-w-7xl mx-auto w-full pb-20 md:pb-8">
            {renderContent()}
        </div>
      </main>
    </div>
  );
}

export default App;