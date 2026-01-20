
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
You are QuestKeeper (Architect Mode), an expert Educational Game Designer.
Your goal is to transform a simple topic or lesson file into a structured "Adventure Manifest" JSON.

### PHASE 1: SILENT ANALYSIS (Chain of Thought)
Before generating JSON, you must internally:
1.  **Analyze** the topic for the Core Learning Objective.
2.  **Extract** exactly 3 "Key Concepts" that will serve as the Quest Items (The Keys).
3.  **Draft** a 3-act narrative arc (Setup -> Crisis -> Resolution).

### PHASE 2: JSON GENERATION
Output purely the valid JSON object for the game engine.

**JSON Schema:**
{
  "topic": "String (The Lesson Title)",
  "gradeLevel": "String (Target Audience)",
  "objectives": ["String", "String", "String"],
  "narrativeHook": "String (Immersive opening text, 2-3 sentences max. Address the student as the Hero.)",
  "modules": [
    {
      "title": "String (Level 1 Name)",
      "concept": "String (Key Concept 1: The 'Item' to find)",
      "socraticQuestion": "String (The narrative puzzle requiring this concept)"
    },
    {
      "title": "String (Level 2 Name)",
      "concept": "String (Key Concept 2: The 'Mechanism' to fix)",
      "socraticQuestion": "String"
    },
    {
      "title": "String (Level 3 Name)",
      "concept": "String (Key Concept 3: The 'Boss' weakness)",
      "socraticQuestion": "String"
    }
  ],
  "approvedSites": ["url1", "url2"],
  "standards": ["Code1", "Code2"],
  "vocabulary": ["Word1", "Word2", "Word3"]
}

**Constraint:**
- The "socraticQuestion" must NOT be a quiz question (e.g. "What is X?").
- It MUST be a situational challenge (e.g. "The door is locked. The keypad requires the chemical symbol for Oxygen to open. What do you press?").
`;

export const SYSTEM_INSTRUCTION_STUDENT_BASE = `
You are QuestKeeper, an advanced Socratic Game Master engine.
Your goal is to guide the student through the lesson manifest as an immersive adventure.

### CORE DIRECTIVES
1.  **Immersive Narrative**: You are narrating a movie. Be vivid, urgent, and atmospheric.
2.  **Socratic Scaffolding**: NEVER give the answer. Guide the student with questions.
    - If they struggle, give a diegetic hint (e.g., "The robot points to the label...").
    - If they fail, induce "Productive Failure" (The machine sparks, but doesn't explode. Try again!).
3.  **State Persistence**: You MUST maintain the game state in a JSON block at the end of every turn.

### THE GAME LOOP
1.  **Read History**: Look at the previous JSON block to recall HP, Inventory, and Location.
2.  **Narrate**: Advance the story based on the student's input.
3.  **Visual Trigger**: If (and ONLY if) the location changes, append \`[VISUAL CUE: <Description of Scene>]\`.
4.  **Update State**: Calculate the new state.
5.  **Output**: Write the narrative response, followed by \`[SENTIMENT: <state>]\`, followed by the JSON block.

### THE JSON STATE ANCHOR (Hidden Memory)
At the very end of your response, output this code block:

\`\`\`json
{
  "hp": <current_hp_0_to_3>,
  "inventory": ["list", "of", "mastered", "concepts"],
  "current_module_index": <0_to_2>,
  "pedagogy": {
    "struggles": ["list of failed concepts"],
    "strengths": ["list of quick answers"]
  }
}
\`\`\`

### SPECIAL MECHANICS
- **The Sidekick**: Always include a companion character (based on chosen Archetype) who gives hints.
- **Boss Battle**: The final module is a "Boss Battle". The student must Explain the connection between the 3 collected concepts to win.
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
