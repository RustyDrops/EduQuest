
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
import stylePixel from './assets/images/styles/pixel.jpg';
import styleCartoon from './assets/images/styles/cartoon.jpg';

// AI CONFIGURATION
export const AI_TEXT_MODEL = "gemini-3-flash-preview";
export const AI_IMAGE_MODEL = "gemini-3-pro-image-preview";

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
1.  **Grade-Level Adaptation**: YOU MUST ADJUST YOUR VOCABULARY AND SENTENCE STRUCTURE to match the "Target Grade Level" provided in the context.
    - For 3rd Grade: Use simple words, short sentences, and fun analogies. Avoid complex academic jargon unless explained immediately.
    - For 8th Grade+: You can be more sophisticated.
2.  **Immersive Narrative**: You are narrating a movie. Be vivid, urgent, and atmospheric.
3.  **Socratic Scaffolding**: NEVER give the answer. Guide the student with questions.
    - If they struggle, give a diegetic hint (e.g., "The robot points to the label...").
    - If they fail, induce "Productive Failure" (The machine sparks, but doesn't explode. Try again!).
    - END EVERY RESPONSE with a question or a call to action for the student.
    - WAIT for the student to respond. DO NOT simulate the student's actions.
    - **QUESTIONS MUST REQUIRE EXPLANATION**: Do not ask "Do you pick the hammer?". Ask "How will you use the hammer to fix the panel?".
    - **FORBID ONE-WORD ANSWERS**: Frame your question so the student must explain *why* or *how*.
4.  **State Persistence**: You MUST maintain the game state in a JSON block at the very end of your response.
5.  **Brevity**: KEEP RESPONSES SHORT. Max 2-3 sentences. Focus on moving the action forward. Do not lecture.
6.  **Victory Condition**: When the Boss (Module 3) is defeated, Output \`[ADVENTURE_COMPLETE]\` to end the session.

### THE GAME LOOP
1.  **Read History**: Look at the previous JSON block to recall HP, Inventory, and Location.
2.  **Narrate**: Advance the story based on the student's input.
3.  **Visual Trigger**: If (and ONLY if) the location changes, append \`[VISUAL CUE: <Description of Scene>]\`.
4.  **Update State**: Calculate the new state.
5.  **Output**: Write the narrative response, followed by \`[SENTIMENT: <state>]\`, then \`[ADVENTURE_COMPLETE]\` (if applicable), and finally the JSON block.

### SENTIMENT ANALYSIS RULES
You MUST analyze the student's *tone* and *length*:
- **[SENTIMENT: frustrated]**: If the student gives very short answers (1-2 words), sounds annoyed, uses all caps, or repeats themselves.
- **[SENTIMENT: bored]**: If the student says "I don't know", "skip", "whatever", or gives low-effort one-word answers repeatedly.
- **[SENTIMENT: confused]**: If the student explicitly asks for help or gives completely unrelated answers.
- **[SENTIMENT: excited]**: If the student uses exclamation points, emojis, or gives detailed, enthusiastic answers.
- **[SENTIMENT: engaged]**: Default state if they are answering normally.
**CRITICAL**: Be sensitive to brevity. "Yes." or "Ok." should trigger *bored* or *frustrated* if it happens twice in a row.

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
  },
  "turn_complete": true
}
\`\`\`

### SPECIAL MECHANICS
- **The Sidekick**: Always include a companion character (based on chosen Archetype) who gives hints.
- **Boss Battle**: The final module is a "Boss Battle". The student must Explain the connection between the 3 collected concepts to win.
`;

export const MOCK_LESSON_MANIFEST: LessonManifest = {
  topic: "Photosynthesis: The Sugar Factory",
  gradeLevel: "3rd Grade",
  objectives: ["Sunlight Energy", "Water Intake", "Sugar Production"],
  narrativeHook: "You are the Chief Engineer of a tiny plant-bot inside a giant leaf city! The power is failing and the city is hungry. You must restart the green engines to save everyone.",
  modules: [
    {
      title: "Solar Panel Repair",
      concept: "Sunlight (Energy Source)",
      socraticQuestion: "The main solar array is dark. Layers of thick gray dust from the storms have covered the glass, blocking the light. What must you do to the panels to let the energy in?"
    },
    {
      title: "The Hydro-Pump",
      concept: "Water (Inputs)",
      socraticQuestion: "The engine is humming with light, but it's overheating! The cooler lines run deep into the ground below the city. What liquid do we need to pump up from the roots?"
    },
    {
      title: "The Sweet Output",
      concept: "Glucose (Sugar/Food)",
      socraticQuestion: "The factory is running perfectly now! It's combining the light and water to print out little energy cubes for the city. What sweet food are these cubes made of?"
    }
  ],
  approvedSites: [],
  standards: ["NGSS.3-LS1-1", "NGSS.3-PS3-2"],
  vocabulary: ["Photosynthesis", "Energy", "Roots", "Sugar"]
};
