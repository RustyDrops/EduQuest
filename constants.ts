
import { Student, Badge, LessonManifest, OptionItem } from './types';

export const MOCK_STUDENTS: Student[] = [
  { id: '1', name: 'Alex Rivera', avatar: 'https://picsum.photos/seed/alex/100/100', learningScore: 88, weeklyGrowth: 12, dailyGrowth: 2, status: 'active' },
  { id: '2', name: 'Sam Jenkins', avatar: 'https://picsum.photos/seed/sam/100/100', learningScore: 72, weeklyGrowth: -5, dailyGrowth: -1, status: 'active' },
  { id: '3', name: 'Jordan Lee', avatar: 'https://picsum.photos/seed/jordan/100/100', learningScore: 94, weeklyGrowth: 5, dailyGrowth: 1, status: 'offline' },
  { id: '4', name: 'Casey Smith', avatar: 'https://picsum.photos/seed/casey/100/100', learningScore: 65, weeklyGrowth: 8, dailyGrowth: 4, status: 'active' },
  { id: '5', name: 'Taylor Doe', avatar: 'https://picsum.photos/seed/taylor/100/100', learningScore: 78, weeklyGrowth: 2, dailyGrowth: 0, status: 'active' },
];

export const INITIAL_BADGES: Badge[] = [
  { id: 'b1', name: 'Explorer Novice', description: 'Started the first journey', imageUrl: 'https://picsum.photos/seed/badge1/200/200', earned: true },
  { id: 'b2', name: 'Socratic Thinker', description: 'Asked a profound question', imageUrl: 'https://picsum.photos/seed/badge2/200/200', earned: false },
  { id: 'b3', name: 'Knowledge Seeker', description: 'Completed 3 modules', imageUrl: 'https://picsum.photos/seed/badge3/200/200', earned: false },
  { id: 'b4', name: 'Master of Logic', description: 'Solved a complex puzzle', imageUrl: 'https://picsum.photos/seed/badge4/200/200', earned: false },
  { id: 'b5', name: 'Team Player', description: 'Helped a fellow student', imageUrl: 'https://picsum.photos/seed/badge5/200/200', earned: false },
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
  { id: 'cyberpunk', label: 'Neon City', image: 'https://picsum.photos/seed/cyber/300/200' },
  { id: 'fantasy', label: 'Enchanted Forest', image: 'https://picsum.photos/seed/forest/300/200' },
  { id: 'space', label: 'Mars Colony', image: 'https://picsum.photos/seed/mars/300/200' },
  { id: 'history', label: 'Ancient Rome', image: 'https://picsum.photos/seed/rome/300/200' },
  { id: 'ocean', label: 'Deep Sea', image: 'https://picsum.photos/seed/ocean/300/200', locked: true },
  { id: 'nano', label: 'Quantum Realm', image: 'https://picsum.photos/seed/nano/300/200', locked: true },
];

export const STYLE_OPTIONS: OptionItem[] = [
  { id: 'pixel', label: 'Pixel Art' },
  { id: 'realistic', label: 'Photorealistic' },
  { id: 'cartoon', label: '3D Cartoon' },
  { id: 'watercolor', label: 'Watercolor' },
  { id: 'anime', label: 'Anime', locked: true },
  { id: 'sketch', label: 'Pencil Sketch', locked: true },
];

export const MOCK_LESSON_MANIFEST: LessonManifest = {
  topic: "The Photosynthesis Adventure",
  gradeLevel: "8th Grade Science",
  objectives: [
    "Understand the inputs and outputs of photosynthesis",
    "Identify the role of chlorophyll and sunlight",
    "Explain the importance of photosynthesis to life on Earth"
  ],
  narrativeHook: "The Great Tree of Life is dying. A thick layer of smog (pollution) has covered the sky, blocking the sun. Without sunlight, the forest cannot breathe. You have been shrunk down to the size of a microscopic nanobot. Your mission: enter a leaf and manually jumpstart the ancient machine.",
  modules: [
    {
      title: "The Chloroplast Gate",
      concept: "Chlorophyll & Light Absorption",
      socraticQuestion: "You are standing before the solar panels of the leaf. They are dark and cold. What specific energy source from the sky do we need to clear the smog for?"
    },
    {
      title: "The Water Splitter",
      concept: "H2O Breakdown",
      socraticQuestion: "The engine is humming, but it's dry! The roots are pumping something up from the ground. What liquid needs to be mixed here to create electrons?"
    },
    {
      title: "The Sugar Factory",
      concept: "Glucose Production",
      socraticQuestion: "Great work! We are making oxygen now. But the tree is still hungry. What sweet substance is the final fuel we are trying to bake in this factory?"
    }
  ],
  approvedSites: [
    "https://www.nationalgeographic.org/encyclopedia/photosynthesis/",
    "https://www.pbslearningmedia.org/subjects/science/life-science/plants/photosynthesis/"
  ]
};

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
  "approvedSites": ["String (url)", "String (url)"]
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

GAME LOOP:
1. Guide the student through the modules.
2. FINAL BOSS: After the last module is complete, DO NOT end immediately.
   - You must initiate a "Final Challenge".
   - Ask 2-3 rapid-fire review questions to verify deep understanding.
   - ONLY after they answer these correctly, give them an EPIC ENDING conclusion.
3. COMPLETION: Only after the epic ending, include the trigger phrase "MISSION_COMPLETE".
`;
