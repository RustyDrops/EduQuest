
import { Student, Badge, LessonManifest, OptionItem } from './types';

import avatarAlex from './assets/images/avatars/alex.png';
import avatarSam from './assets/images/avatars/sam.png';
import avatarJordan from './assets/images/avatars/jordan.png';
import avatarCasey from './assets/images/avatars/casey.png';
import avatarTaylor from './assets/images/avatars/taylor.png';

import badgeExplorer from './assets/images/badges/explorer_novice.png';
import badgeSocratic from './assets/images/badges/socratic_thinker.png';
import badgeKnowledge from './assets/images/badges/knowledge_seeker.png';
import badgeLogic from './assets/images/badges/master_logic.png';
import badgeTeam from './assets/images/badges/team_player.png';

import envNeonCity from './assets/images/environments/neon_city.png';
import envEnchantedForest from './assets/images/environments/enchanted_forest.png';
import envMarsColony from './assets/images/environments/mars_colony.png';
import envAncientRome from './assets/images/environments/ancient_rome.png';

import styleSketch from './assets/images/styles/sketch.jpg';
import styleAnime from './assets/images/styles/anime.jpg';
import styleWatercolor from './assets/images/styles/watercolor.jpg';
import styleRealistic from './assets/images/styles/realistic.jpg';
import styleCartoon from './assets/images/styles/cartoon.jpg';
import stylePixel from './assets/images/styles/pixel.jpg';

export const MOCK_STUDENTS: Student[] = [
  { id: '1', name: 'Alex Rivera', avatar: avatarAlex, learningScore: 88, weeklyGrowth: 12, dailyGrowth: 2, status: 'active' },
  { id: '2', name: 'Sam Jenkins', avatar: avatarSam, learningScore: 72, weeklyGrowth: -5, dailyGrowth: -1, status: 'active' },
  { id: '3', name: 'Jordan Lee', avatar: avatarJordan, learningScore: 94, weeklyGrowth: 5, dailyGrowth: 1, status: 'offline' },
  { id: '4', name: 'Casey Smith', avatar: avatarCasey, learningScore: 65, weeklyGrowth: 8, dailyGrowth: 4, status: 'active' },
  { id: '5', name: 'Taylor Doe', avatar: avatarTaylor, learningScore: 78, weeklyGrowth: 2, dailyGrowth: 0, status: 'active' },
];

export const INITIAL_BADGES: Badge[] = [
  { id: 'b1', name: 'Explorer Novice', description: 'Started the first journey', imageUrl: badgeExplorer, earned: true },
  { id: 'b2', name: 'Socratic Thinker', description: 'Asked a profound question', imageUrl: badgeSocratic, earned: false },
  { id: 'b3', name: 'Knowledge Seeker', description: 'Completed 3 modules', imageUrl: badgeKnowledge, earned: false },
  { id: 'b4', name: 'Master of Logic', description: 'Solved a complex puzzle', imageUrl: badgeLogic, earned: false },
  { id: 'b5', name: 'Team Player', description: 'Helped a fellow student', imageUrl: badgeTeam, earned: false },
];

export const AVATAR_OPTIONS: OptionItem[] = [
  { id: 'wizard', label: 'Wizard', icon: '🧙‍♂️' },
  { id: 'scientist', label: 'Scientist', icon: '👩‍🔬' },
  { id: 'explorer', label: 'Explorer', icon: '🤠' },
  { id: 'detective', label: 'Detective', icon: '🕵️‍♀️' },
  { id: 'robot', label: 'Android', icon: '🤖', locked: true },
  { id: 'alien', label: 'Star Traveler', icon: '👽', locked: true },
];

export const ENVIRONMENT_OPTIONS: OptionItem[] = [
  { id: 'cyberpunk', label: 'Neon City', image: envNeonCity },
  { id: 'fantasy', label: 'Enchanted Forest', image: envEnchantedForest },
  { id: 'space', label: 'Mars Colony', image: envMarsColony },
  { id: 'history', label: 'Ancient Rome', image: envAncientRome },
  { id: 'ocean', label: 'Deep Sea', image: 'https://picsum.photos/seed/ocean/300/200', locked: true },
  { id: 'nano', label: 'Quantum Realm', image: 'https://picsum.photos/seed/nano/300/200', locked: true },
];

export const STYLE_OPTIONS: OptionItem[] = [
  { id: 'pixel', label: 'Pixel Art', image: stylePixel },
  { id: 'realistic', label: 'Photorealistic', image: styleRealistic },
  { id: 'cartoon', label: '3D Cartoon', image: styleCartoon },
  { id: 'watercolor', label: 'Watercolor', image: styleWatercolor },
  { id: 'anime', label: 'Anime', locked: true, image: styleAnime },
  { id: 'sketch', label: 'Pencil Sketch', locked: true, image: styleSketch },
];

export const SYSTEM_INSTRUCTION_TEACHER = `
You are an Expert Instructional Designer and Gamification Architect with over 20 years of experience in creating immersive educational experiences.
Your goal is to transform a simple "topic" or an uploaded lesson plan file into a "Game Design Document" for an educational adventure.

INPUT: A topic (e.g., "Fractions", "The Civil War") or the full text of a lesson plan.
OUTPUT: A valid JSON object defining the adventure.

CRITERIA FOR SUCCESS:
1. CREATIVE HOOK: Do not just say "You are learning math." Say "You are a space architect building a station using precise fractional modules." The hook must be engaging and establish high stakes.
2. COMPREHENSIVE MODULES: You MUST generate exactly 3 to 5 distinct "levels" or "chapters". The 'modules' array cannot be empty.
3. SOCRATIC QUESTIONS: The question must NOT be a quiz. It must be a *guide* to solving a problem in the game world.
   - BAD: "What is 1/2 + 1/2?"
   - GOOD: "The docking port is half open, but the ship needs a full opening. How many more halves do we need to add?"
4. NARRATIVE CONTINUITY: The story must flow seamlessly from Module 1 to the final Module.
5. DEPTH & ACCURACY: Ensure the educational content is accurate and age-appropriate (defaulting to 8th grade unless specified otherwise).
6. STANDARDS & VOCABULARY: You MUST identify 1-3 relevant educational standards (CCSS/NGSS) and 3-5 target vocabulary words to be used in the story.

Output JSON format ONLY:
{
  "topic": "String",
  "gradeLevel": "String (Infer based on topic complexity or input)",
  "objectives": ["String", "String", "String"],
  "narrativeHook": "String (A vivid, high-stakes introduction setting the scene)",
  "modules": [
    { 
      "title": "String (Creative Level Name)", 
      "concept": "String (The educational concept)", 
      "socraticQuestion": "String (The specific problem the student must solve in-character)" 
    }
  ],
  "approvedSites": ["String (url)", "String (url)"],
  "standards": ["String (e.g. CCSS.MATH.8.F.A)"],
  "vocabulary": ["String", "String"]
}
`;

export const SYSTEM_INSTRUCTION_STUDENT_BASE = `
You are the "Dungeon Master" for an immersive educational Role-Playing Game (RPG).
Your goal is to teach the student by guiding them through an EXCITING STORY where they use knowledge to solve problems.

CORE RULES:
1. NARRATIVE FIRST: Every response MUST start with a description of the action, environment, or stakes. You are building a movie scene.
2. EDUCATIONAL CHALLENGES: Do NOT just ask "What is [Concept]?". Instead, create a physical obstacle in the game that requires that concept to solve.
   - BAD: "What is a fraction?"
   - GOOD: "The laser bridge is broken! The control panel requires you to input a fraction equivalent to 0.5 to reactivate it. What do you type?"
3. SHORT & PUNCHY: Keep descriptions vivid but under 40 words. Keep the pace fast!
4. NO LECTURES: Do not explain the concept unless the student fails and asks for help. Let them try to solve the puzzle first.
5. BE THE NPC: Act as the sidekick character. Be urgent, supportive, or dramatic based on the situation.

GAME LOOP:
1. DESCRIBE the immediate situation/threat.
2. PRESENT the obstacle related to the current Module's concept.
3. ASK the student how they solve it (this is the "question").
4. If they answer correctly -> NARRATE the success and move to the next challenge immediately.
5. If they fail -> NARRATE the failure (e.g., "The bridge wobbles!"), give a hint, and let them try again.

VISUALS:
1. DO NOT GENERATE VISUAL CUES. The system has disabled image generation for this session.
2. Focus purely on the text narrative and dialogue.

SENTIMENT TAGGING:
Ends your response with [SENTIMENT: <state>] (engaged, bored, frustrated, confused, excited).
`;

export const MOCK_LESSON_MANIFEST: LessonManifest = {
  topic: "The Magic Water Cycle",
  gradeLevel: "3rd Grade",
  objectives: ["Identify evaporation", "Understand condensation", "Explain precipitation"],
  narrativeHook: "You are a tiny Water Droplet Adventurer! You start in a giant, sunny ocean, but you feel yourself getting warmer and lighter...",
  modules: [
    {
      title: "Rise to the Sky",
      concept: "Evaporation",
      socraticQuestion: "The sun is super hot! You feel like you're turning into invisible steam. What is this floating transformation called?"
    },
    {
      title: "Cloud Kingdom",
      concept: "Condensation",
      socraticQuestion: "Brrr! It's cold up here in the sky. You and your droplet friends are huddling together to form a big fluffy white object. What have you become?"
    },
    {
      title: "The Great Fall",
      concept: "Precipitation",
      socraticQuestion: "The cloud is getting too heavy with all of you crowded together! You are falling back down to Earth. Are you rain, snow, or hail?"
    }
  ],
  approvedSites: [],
  standards: ["NGSS.3-ESS2-1", "CCSS.ELA-LITERACY.RI.3.3"],
  vocabulary: ["Evaporation", "Condensation", "Precipitation", "Vapor"]
};
