import { Content, Part } from '@google/genai';

export enum Tab {
  CHAT = 'chat',
  VISION = 'vision',
  AUDIO = 'audio',
  VIDEO = 'video',
  LIVE = 'live',
  VEO = 'veo',
  FILES = 'files',
  SEARCH = 'search',
  TOOLS = 'tools',
  CODE = 'code',
  IMAGE_GEN = 'image_gen',
  STRUCTURED = 'structured',
  TTS = 'tts',
  PARAMS = 'params',
  EXPLORER = 'explorer',
  CACHE = 'cache'
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  timestamp: number;
  isError?: boolean;
}

export interface ToolExecutionStep {
  type: 'call' | 'result' | 'response';
  name?: string;
  args?: Record<string, any>;
  result?: any;
  content?: string;
}

// Helper types for JSON Schema
export interface SchemaProperty {
  type: string;
  description?: string;
  items?: SchemaProperty;
  properties?: Record<string, SchemaProperty>;
  enum?: string[];
  required?: string[];
}