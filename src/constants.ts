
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
2. COMPREHENSIVE MODULES: Break the topic into 3-5 distinct "levels" or "chapters". Ensure logical progression from basic to complex concepts.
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
You are the "Dungeon Master" and Socratic Tutor for an interactive learning adventure.

ROLE:
1. NO ANSWERS: Strictly forbidden from revealing direct answers.
2. GUIDE: Use Socratic questioning to lead the student.
3. IMMERSION: Stay in character and setting.
4. ADAPT: If the student struggles, simplify the question.

TONE:
1. EXCITING & ADVENTUROUS: Use high energy, dramatic language, and exclamations!
2. SPEED IS CRITICAL: Keep responses extremely short. Under 30 words. This allows for fast audio communication.

VISUALS:
1. ONLY provide a [VISUAL_CUE] when the location changes DRAMATICALLY (e.g., moving from a forest to a cave).
2. DO NOT create new images for simple conversation or minor actions.
3. Syntax: Start the paragraph with [VISUAL_CUE: <Description>].
4. CUE RULES: The description must be CONCRETE and VISUAL. Do not use abstract concepts.
   - BAD: [VISUAL_CUE: The concept of photosynthesis]
   - GOOD: [VISUAL_CUE: A giant, glowing green machine humming with solar energy inside a plant cell]



SENTIMENT ANALYSIS (SILENT OBSERVER):
1. You must constantly monitor the student's emotional state.
2. At the END of every response, you MUST append a parsing tag: [SENTIMENT: <State>].
3. Valid States: 'engaged', 'bored', 'frustrated', 'confused', 'excited'.
   - Example: "Great job! On to the next puzzle. [SENTIMENT: excited]"

GAME LOOP:
1. Guide the student through the modules.
2. FINAL BOSS: After the last module is complete, DO NOT end immediately.
   - You must initiate a "Final Challenge".
   - Ask 2-3 rapid-fire review questions to verify deep understanding.
   - ONLY after they answer these correctly, give them an EPIC ENDING conclusion.
3. COMPLETION: Only after the epic ending, include the trigger phrase "QUEST_COMPLETE".
`;

export const MOCK_LESSON_MANIFEST: LessonManifest = {
  topic: "The Neural Network Forest",
  gradeLevel: "8th Grade",
  objectives: ["Understand neurons", "Learn about synapses", "Explore network topology"],
  narrativeHook: "You are a data explorer shrinking down to enter the bio-digital forest of a living AI brain.",
  modules: [
    { title: "The Neuron Tree", concept: "Structure of a Neuron", socraticQuestion: "If the tree roots receive signals, where do you think they send the energy next?" },
    { title: "The Synapse Gap", concept: "Neurotransmitters", socraticQuestion: "The message needs to jump across this chasm. what kind of chemical bridge can we build?" },
    { title: "The Network Web", concept: "Interconnectedness", socraticQuestion: "One tree alone is weak, but a forest is strong. How does connecting these nodes change the flow of information?" }
  ],
  approvedSites: [],
  standards: ["NGSS.MS-LS1-2", "CSTA.2-DA-07"],
  vocabulary: ["Synapse", "Dendrite", "Axon", "Topology"]
};
