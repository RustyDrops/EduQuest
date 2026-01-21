
export type Sentiment = 'engaged' | 'bored' | 'frustrated' | 'confused' | 'excited';

export interface Student {
  id: string;
  name: string;
  avatar: string;
  learningScore: number;
  weeklyGrowth: number;
  dailyGrowth: number;
  status: 'active' | 'offline';
  currentSentiment?: Sentiment;
  lastIntervention?: number;
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  earned: boolean;
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}

export interface AdventureConfig {
  characterType: string;
  environment: string;
  visualStyle: string;
}

export interface LessonManifest {
  topic: string;
  gradeLevel: string;
  objectives: string[];
  narrativeHook: string;
  modules: {
    title: string;
    concept: string;
    socraticQuestion: string;
  }[];
  approvedSites: string[];
  standards: string[];
  vocabulary: string[];
  useLiveMode?: boolean;
}

export interface OptionItem {
  id: string;
  label: string;
  icon?: string;
  image?: string;
  locked?: boolean;
}

export enum AppMode {
  LANDING = 'LANDING',
  TEACHER = 'TEACHER',
  STUDENT = 'STUDENT',
}

export enum StudentState {
  SETUP = 'SETUP',
  WAITING = 'WAITING',
  ADVENTURE = 'ADVENTURE',
  BADGE_CASE = 'BADGE_CASE',
}
