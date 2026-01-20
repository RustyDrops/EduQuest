
import React, { useState } from 'react';
import { BookOpen, GraduationCap } from 'lucide-react';
import TeacherPortal from './components/TeacherPortal';
import StudentPortal from './components/StudentPortal';
import { AppMode, LessonManifest } from './types';

import landingBg from './assets/images/landing_background.png';

function App() {
  const [mode, setMode] = useState<AppMode>(AppMode.LANDING);
  const [activeManifest, setActiveManifest] = useState<LessonManifest | null>(null);
  const [isSessionUnlocked, setIsSessionUnlocked] = useState(false);

  // Load persisted manifest on mount
  React.useEffect(() => {
    const savedManifest = localStorage.getItem('eduquest_teacher_manifest');
    if (savedManifest) {
      try {
        const parsed = JSON.parse(savedManifest);
        setActiveManifest(parsed);
      } catch (e) {
        console.error("Failed to parse saved manifest", e);
      }
    }
  }, []);

  const handleUnlockSession = (manifest: LessonManifest) => {
    setActiveManifest(manifest);
    setIsSessionUnlocked(true);
    // In a real app, this would trigger a socket event. 
    // Here we just update state, and if you open a student tab it works.
    alert(`Session Unlocked for topic: ${manifest.topic}. You can now switch to Student View to test.`);
  };

  if (mode === AppMode.TEACHER) {
    return (
      <TeacherPortal
        onUnlockSession={handleUnlockSession}
        isSessionUnlocked={isSessionUnlocked}
        onBack={() => setMode(AppMode.LANDING)}
      />
    );
  }

  if (mode === AppMode.STUDENT) {
    return (
      <StudentPortal
        isUnlocked={isSessionUnlocked}
        lessonManifest={activeManifest}
        onBack={() => setMode(AppMode.LANDING)}
      />
    );
  }

  // Landing Screen
  return (
    <div className="min-h-screen bg-white flex flex-col">
      <nav className="border-b border-gray-100 p-6 flex justify-between items-center">
        <div className="font-bold text-2xl text-indigo-600 tracking-tight">EduQuest</div>
      </nav>

      <div className="flex-1 flex flex-col items-center justify-center p-6 bg-cover bg-center relative" style={{ backgroundImage: `url(${landingBg})` }}>
        <div className="absolute inset-0 bg-white/90 backdrop-blur-sm"></div>

        <div className="relative z-10 max-w-4xl w-full text-center space-y-12">

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-2xl mx-auto">
            <button
              onClick={() => setMode(AppMode.TEACHER)}
              className="group p-8 bg-white rounded-2xl shadow-xl hover:shadow-2xl transition-all border border-gray-100 hover:border-indigo-200 text-left relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                <BookOpen className="w-24 h-24 text-indigo-600" />
              </div>
              <div className="w-12 h-12 bg-indigo-100 rounded-xl flex items-center justify-center mb-4 text-indigo-600">
                <BookOpen className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold text-gray-900 mb-2">Teacher Portal</h2>
              <p className="text-sm text-gray-500">
                Upload lesson plans, orchestrate AI agents, and monitor real-time class analytics.
              </p>
            </button>

            <button
              onClick={() => setMode(AppMode.STUDENT)}
              className="group p-8 bg-white rounded-2xl shadow-xl hover:shadow-2xl transition-all border border-gray-100 hover:border-purple-200 text-left relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                <GraduationCap className="w-24 h-24 text-purple-600" />
              </div>
              <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center mb-4 text-purple-600">
                <GraduationCap className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold text-gray-900 mb-2">Student Portal</h2>
              <p className="text-sm text-gray-500">
                Enter the simulation. Customize your avatar and learn through adaptive storytelling.
              </p>
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}

export default App;
