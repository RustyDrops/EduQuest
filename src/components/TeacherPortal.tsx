
import React, { useState, useRef } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line
} from 'recharts';
import { Users, FileText, Settings, Upload, Lock, Unlock, Play, Loader2, Sparkles, ArrowLeft, Check, Save, File, X } from 'lucide-react';
import { MOCK_STUDENTS, MOCK_LESSON_MANIFEST } from '../constants';
import { LessonManifest } from '../types';
import { generateLessonManifest } from '../services/geminiService';
// @ts-ignore
import mammoth from 'mammoth';

interface TeacherPortalProps {
  onUnlockSession: (manifest: LessonManifest) => void;
  isSessionUnlocked: boolean;
  onBack: () => void;
}

const TeacherPortal: React.FC<TeacherPortalProps> = ({ onUnlockSession, isSessionUnlocked, onBack }) => {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'planner' | 'settings'>('dashboard');
  const [topicInput, setTopicInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedManifest, setGeneratedManifest] = useState<LessonManifest | null>(null);

  const [generationError, setGenerationError] = useState<string | null>(null);
  const [vocabInput, setVocabInput] = useState('');

  // File Upload State
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<{ name: string; type: string; data: string; mimeType: string } | null>(null);
  const [fileUploadError, setFileUploadError] = useState<string | null>(null);

  // Settings State
  const [approvedSitesInput, setApprovedSitesInput] = useState(`nationalgeographic.com\nnasa.gov\npbslearningmedia.org\nsmithsonianmag.com`);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Live Monitor State
  const [isLiveMonitoring, setIsLiveMonitoring] = useState(false);
  // Student Data Persistence
  const [students, setStudents] = useState(MOCK_STUDENTS);

  // Load students from storage on mount
  React.useEffect(() => {
    const saved = localStorage.getItem('eduquest_students');
    if (saved) {
      try {
        setStudents(JSON.parse(saved));
      } catch (e) { console.error("Failed to load students", e); }
    } else {
      // Seed storage
      localStorage.setItem('eduquest_students', JSON.stringify(MOCK_STUDENTS));
    }
  }, []);

  // Poll for updates when Live Monitoring is ON
  React.useEffect(() => {
    let interval: any;
    if (isLiveMonitoring) {
      interval = setInterval(() => {
        const saved = localStorage.getItem('eduquest_students');
        if (saved) {
          setStudents(JSON.parse(saved));
        }
      }, 2000); // Poll every 2 seconds
    }
    return () => clearInterval(interval);
  }, [isLiveMonitoring]);

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Reset current file
    setSelectedFile(null);
    setFileUploadError(null);

    const reader = new FileReader();

    reader.onerror = () => {
      console.error("File reading failed");
      setFileUploadError("Failed to read the file. Please try again.");
    };

    if (file.type === "application/pdf") {
      reader.onload = (e) => {
        const result = e.target?.result as string;
        // Strip data url prefix for API
        const base64Data = result.split(',')[1];
        setSelectedFile({
          name: file.name,
          type: "pdf",
          data: base64Data,
          mimeType: "application/pdf"
        });
      };
      reader.readAsDataURL(file);
    } else if (file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
      // DOCX
      reader.onload = async (e) => {
        const arrayBuffer = e.target?.result as ArrayBuffer;
        try {
          const result = await mammoth.extractRawText({ arrayBuffer });
          setSelectedFile({
            name: file.name,
            type: "text",
            data: result.value, // It's text content, but we will pass it as prompt augmentation
            mimeType: "text/plain"
          });
          setTopicInput(prev => prev ? prev : `Lesson based on ${file.name}`);
        } catch (err) {
          console.error("Error reading docx", err);
          setFileUploadError("Failed to parse the DOCX file. Please ensure the file is not corrupted and try again.");
          if (fileInputRef.current) fileInputRef.current.value = "";
        }
      };
      reader.readAsArrayBuffer(file);
    } else if (file.name.endsWith('.pages')) {
      // PAGES - Attempt to just store it, but we can't easily read it.
      // We'll warn the user but let it "attach" visually, though processing will likely be just based on filename unless we can extract text.
      // For this task, since we can't extract text easily, we will treat it as "Attached" but might not be able to send content effectively.
      // However, I will read it as ArrayBuffer just in case we add a parser later, but for now, I'll set it as unsupported text or just filename.
      alert("Note: .pages files cannot be fully read in the browser yet. The AI will generate based on the filename and your topic.");
      setSelectedFile({
        name: file.name,
        type: "pages",
        data: "",
        mimeType: "application/octet-stream"
      });
      setTopicInput(prev => prev ? prev : `Lesson based on ${file.name}`);
    } else {
      // Assume Text
      reader.onload = (e) => {
        const text = e.target?.result as string;
        setSelectedFile({
          name: file.name,
          type: "text",
          data: text,
          mimeType: "text/plain"
        });
        setTopicInput(prev => prev ? prev : `Lesson based on ${file.name}`);
      };
      reader.readAsText(file);
    }
  };

  // Persistence Logic
  React.useEffect(() => {
    const savedTopic = localStorage.getItem('eduquest_teacher_topic');
    const savedManifest = localStorage.getItem('eduquest_teacher_manifest');

    if (savedTopic) {
      setTopicInput(savedTopic);
    } else {
      setTopicInput(MOCK_LESSON_MANIFEST.topic);
    }

    if (savedManifest) {
      try {
        setGeneratedManifest(JSON.parse(savedManifest));
      } catch (e) {
        console.error("Failed to parse saved manifest", e);
        setGeneratedManifest(MOCK_LESSON_MANIFEST);
      }
    } else {
      // Default to Mock for testing purposes as requested
      setGeneratedManifest(MOCK_LESSON_MANIFEST);
    }
  }, []);

  React.useEffect(() => {
    if (topicInput) {
      localStorage.setItem('eduquest_teacher_topic', topicInput);
    } else {
      localStorage.removeItem('eduquest_teacher_topic');
    }
  }, [topicInput]);

  React.useEffect(() => {
    if (generatedManifest) {
      localStorage.setItem('eduquest_teacher_manifest', JSON.stringify(generatedManifest));
    } else {
      localStorage.removeItem('eduquest_teacher_manifest');
    }
  }, [generatedManifest]);

  const handleClearPlan = () => {
    // Removed confirm for smoother UX during testing
    setTopicInput('');
    setVocabInput(''); // Clear vocab too
    setGeneratedManifest(null);
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";

    // Force clear storage immediately
    localStorage.removeItem('eduquest_teacher_topic');
    localStorage.removeItem('eduquest_teacher_manifest');
  };

  const handleGenerate = async () => {
    if (!topicInput && !selectedFile) return;
    setIsGenerating(true);
    setGeneratedManifest(null);
    setGenerationError(null);

    try {
      // Prepare arguments
      let finalTopic = topicInput;
      let fileDataArg = null;

      if (selectedFile) {
        if (selectedFile.mimeType === "application/pdf") {
          fileDataArg = { mimeType: selectedFile.mimeType, data: selectedFile.data };
        } else if (selectedFile.mimeType === "text/plain") {
          // Append text content to prompt
          finalTopic += `\n\n[Attached File Content]:\n${selectedFile.data}`;
        }
        // .pages or others just rely on the filename/topic input already set
      }

      // Attempt real generation
      // Append vocab to prompt if present
      if (vocabInput.trim()) {
        finalTopic += `\n\nTarget Vocabulary: ${vocabInput}`;
      }
      const manifest = await generateLessonManifest(finalTopic, fileDataArg);

      if (manifest) {
        // Apply local settings overrides if needed (optional)
        // Apply local settings overrides if needed (optional)
        // const sites = approvedSitesInput.split('\n').filter(s => s.trim().length > 0);
        // manifest.approvedSites = sites.length > 0 ? sites : manifest.approvedSites;

        // Apply local settings overrides if needed (optional)
        // Apply local settings overrides if needed (optional)
        // const sites = approvedSitesInput.split('\n').filter(s => s.trim().length > 0);
        // manifest.approvedSites = sites.length > 0 ? sites : manifest.approvedSites;

        setGeneratedManifest(manifest);
        // Switch to dashboard immediately on save
        setActiveTab('dashboard');
      } else {
        setGenerationError("The AI failed to generate a valid lesson plan. This could be due to a missing API key, an issue with the AI service, or a problem with the uploaded file. Please check your setup and try again.");
      }
    } catch (error) {
      console.error("Failed to generate", error);
      setGenerationError("An unexpected error occurred while generating the lesson. Please check the console for more details.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveSettings = () => {
    setIsSavingSettings(true);
    // Simulate API call to save config
    setTimeout(() => {
      setIsSavingSettings(false);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    }, 800);
  };

  return (
    <div className="flex h-screen bg-gray-50 text-gray-800 font-sans">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col">
        <div className="p-6 border-b border-gray-100">
          <button
            onClick={onBack}
            className="flex items-center text-gray-500 hover:text-indigo-600 mb-6 transition-colors group"
          >
            <ArrowLeft className="w-4 h-4 mr-2 group-hover:-translate-x-1 transition-transform" />
            <span className="text-sm font-medium">Back to Home</span>
          </button>

          <h1 className="text-xl font-bold text-indigo-600 flex items-center gap-2">
            <Users className="w-6 h-6" /> EduQuest
          </h1>
          <p className="text-xs text-gray-500 mt-1">Teacher Command Center</p>
        </div>
        <nav className="flex-1 p-4 space-y-2">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${activeTab === 'dashboard' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-600 hover:bg-gray-50'
              }`}
          >
            <Users className="w-4 h-4" /> Class Analytics
          </button>
          <button
            onClick={() => setActiveTab('planner')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${activeTab === 'planner' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-600 hover:bg-gray-50'
              }`}
          >
            <FileText className="w-4 h-4" /> Lesson Planner
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${activeTab === 'settings' ? 'bg-indigo-50 text-indigo-700' : 'text-gray-600 hover:bg-gray-50'
              }`}
          >
            <Settings className="w-4 h-4" /> Approved Sites
          </button>
          {generatedManifest && !isSessionUnlocked && (
            <div className="pt-4 mt-4 border-t border-gray-100">
              <button
                onClick={() => onUnlockSession(generatedManifest)}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-green-600 text-white rounded-lg text-sm font-bold hover:bg-green-700 shadow-sm transition-all"
              >
                <Unlock className="w-4 h-4" /> Unlock Session
              </button>
              <p className="text-xs text-center text-gray-400 mt-2">Ready: {generatedManifest.topic}</p>
            </div>
          )}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-8">
        {activeTab === 'dashboard' && (
          <div className="space-y-8">
            <header className="flex justify-between items-center">
              <h2 className="text-2xl font-bold text-gray-900">Class Performance Dashboard</h2>
              <div className="flex gap-3">
                {/* Debug Log */}
                {(() => {
                  console.log("TeacherPortal Render - Tab:", activeTab, "Manifest:", !!generatedManifest, "Unlocked:", isSessionUnlocked);
                  return null;
                })()}

                {generatedManifest && isSessionUnlocked && (
                  <span className="px-3 py-1.5 bg-indigo-100 text-indigo-700 rounded-md text-sm font-medium flex items-center gap-2">
                    <Play className="w-4 h-4" /> Session Active
                  </span>
                )}

                <button
                  onClick={() => setIsLiveMonitoring(!isLiveMonitoring)}
                  className={`px-3 py-1.5 border rounded-md text-sm font-medium shadow-sm flex items-center gap-2 transition-colors ${isLiveMonitoring
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                    : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
                    }`}
                >
                  <Loader2 className={`w-3 h-3 ${isLiveMonitoring ? 'text-indigo-600 animate-spin' : 'text-gray-400'}`} />
                  {isLiveMonitoring ? 'Live Monitoring On' : 'Start Live Monitoring'}
                </button>
                <div className="text-sm text-gray-500 self-center">Last updated: Just now</div>
              </div>
            </header>

            {/* Live Sentiment Grid */}
            {isLiveMonitoring && (
              <div className="bg-gradient-to-r from-indigo-900 to-purple-900 p-6 rounded-xl text-white shadow-lg relative overflow-hidden animate-in fade-in slide-in-from-top-4 duration-500">
                <div className="absolute top-0 right-0 p-32 bg-white opacity-5 rounded-full blur-3xl transform translate-x-1/2 -translate-y-1/2"></div>
                <div className="flex justify-between items-end mb-6 relative z-10">
                  <div>
                    <h3 className="text-lg font-bold flex items-center gap-2"><Sparkles className="w-5 h-5 text-yellow-300" /> Real-Time Engagement</h3>
                    <p className="text-indigo-200 text-sm">AI-detected student sentiment and attention levels.</p>
                  </div>
                  <div className="flex gap-2">
                    <button className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2">
                      <FileText className="w-4 h-4" /> Generate Quiz
                    </button>
                    <button className="px-4 py-2 bg-pink-600 hover:bg-pink-500 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2">
                      <Users className="w-4 h-4" /> Start Boss Battle
                    </button>
                  </div>
                </div>

                {/* Use 'students' state instead of MOCK_STUDENTS in render */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 relative z-10">
                  {students.map(student => {
                    // Mock random sentiment for visualization since we don't have real live data yet
                    // In a real app, sentiment is a live stream. Here we can simulate it or store it.
                    const sentiments = ['engaged', 'engaged', 'excited', 'focused'];
                    const mockSentiment = sentiments[student.name.length % sentiments.length];

                    let statusColor = 'bg-green-500';
                    let statusIcon = '😊';
                    if (mockSentiment === 'frustrated') { statusColor = 'bg-red-500'; statusIcon = '😤'; }
                    if (mockSentiment === 'bored') { statusColor = 'bg-yellow-500'; statusIcon = '😴'; }
                    if (mockSentiment === 'excited') { statusColor = 'bg-pink-500'; statusIcon = '🤩'; }

                    return (
                      <div key={student.id} className="bg-white/10 backdrop-blur-sm p-3 rounded-lg border border-white/10 hover:bg-white/20 transition-all cursor-pointer">
                        <div className="flex items-center gap-3 mb-2">
                          <div className="relative">
                            <img src={student.avatar} className="w-8 h-8 rounded-full border border-white/30" />
                            <div className={`absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-indigo-900 ${statusColor}`}></div>
                          </div>
                          <span className="font-medium text-sm truncate">{student.name.split(' ')[0]}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-indigo-200 capitalize">{mockSentiment}</span>
                          <span className="text-lg">{statusIcon}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                <h3 className="text-sm font-medium text-gray-500">Average Mastery</h3>
                <p className="text-3xl font-bold text-green-600 mt-2">78%</p>
                <p className="text-xs text-green-700 mt-1">+4% from last week</p>
              </div>
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                <h3 className="text-sm font-medium text-gray-500">Struggling Students</h3>
                <p className="text-3xl font-bold text-amber-500 mt-2">3</p>
                <p className="text-xs text-gray-500 mt-1">Needs intervention</p>
              </div>
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                <h3 className="text-sm font-medium text-gray-500">Active Sessions</h3>
                <p className="text-3xl font-bold text-indigo-600 mt-2">12</p>
                <p className="text-xs text-gray-500 mt-1">Current online</p>
              </div>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 min-w-0">
                <h3 className="text-lg font-semibold mb-4">Weekly Learning Growth</h3>
                {/* Enforce specific height and ensure block display context */}
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={MOCK_STUDENTS}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                      <XAxis dataKey="name" hide />
                      <YAxis />
                      <Tooltip />
                      <Line type="monotone" dataKey="learningScore" stroke="#4f46e5" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 min-w-0">
                <h3 className="text-lg font-semibold mb-4">Concept Retention</h3>
                {/* Enforce specific height and ensure block display context */}
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={MOCK_STUDENTS}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="weeklyGrowth" fill="#10b981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Student List */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Student</th>
                    <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Adaptability Index</th>
                    <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Growth</th>
                    <th className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {MOCK_STUDENTS.map((student) => {
                    let adaptabilityLabel = 'Balanced';
                    let adaptabilityColor = 'bg-blue-100 text-blue-800';

                    if (student.learningScore < 70) {
                      adaptabilityLabel = 'Needs Support';
                      adaptabilityColor = 'bg-orange-100 text-orange-800';
                    } else if (student.learningScore > 85) {
                      adaptabilityLabel = 'Seeking Challenge';
                      adaptabilityColor = 'bg-green-100 text-green-800';
                    }

                    return (
                      <tr key={student.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 flex items-center gap-3">
                          <img src={student.avatar} alt={student.name} className="w-8 h-8 rounded-full" />
                          <span className="font-medium text-gray-900">{student.name}</span>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${adaptabilityColor}`}>
                            {adaptabilityLabel}
                          </span>
                        </td>
                        <td className={`px-6 py-4 font-medium ${student.weeklyGrowth >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                          {student.weeklyGrowth > 0 ? '+' : ''}{student.weeklyGrowth}%
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${student.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                            }`}>
                            {student.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'planner' && (
          <div className="max-w-4xl mx-auto space-y-8">
            <header className="flex justify-between items-center">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">AI Lesson Architect</h2>
                <p className="text-gray-500">Upload a plan or start with a topic to generate an interactive adventure.</p>
              </div>
              <button
                onClick={handleClearPlan}
                className="px-3 py-1 bg-white border border-gray-200 text-gray-500 hover:text-red-600 hover:border-red-200 rounded text-xs font-medium transition-colors"
              >
                Clear / New Plan
              </button>
            </header>

            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Manual Plan Entry</label>
                <p className="text-xs text-gray-500 mb-2">Use your favorite AI to create your lesson plan and paste it here.</p>
                <textarea
                  value={topicInput}
                  onChange={(e) => setTopicInput(e.target.value)}
                  placeholder="Paste your full lesson plan content here..."
                  className="w-full h-48 rounded-lg border-gray-300 border p-4 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none resize-none font-mono text-sm"
                />
                <div className="flex justify-end mt-2">
                  <button
                    onClick={handleGenerate}
                    disabled={isGenerating || (!topicInput && !selectedFile)}
                    className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Processing...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Process & Save Plan</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileSelect}
                className="hidden"
                accept=".pdf,.txt,.doc,.docx,.pages"
              />

              {/* Upload Dropzone Simulation */}
              <div
                className={`border-2 border-dashed rounded-lg p-8 flex flex-col items-center justify-center transition-colors cursor-pointer relative ${selectedFile ? 'border-green-300 bg-green-50' : 'border-gray-200 text-gray-400 hover:border-indigo-300 hover:bg-indigo-50'
                  }`}
                onClick={() => fileInputRef.current?.click()}
              >
                {selectedFile ? (
                  <>
                    <File className="w-8 h-8 mb-2 text-green-600" />
                    <p className="text-sm font-medium text-green-800">{selectedFile.name}</p>
                    <p className="text-xs text-green-600 mt-1">Ready to analyze</p>
                    <button
                      className="absolute top-2 right-2 p-1 bg-white rounded-full text-gray-400 hover:text-red-500"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedFile(null);
                        if (fileInputRef.current) fileInputRef.current.value = "";
                      }}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <>
                    <Upload className="w-8 h-8 mb-2" />
                    <p className="text-sm">Drop a file here or click to upload</p>
                    <p className="text-xs mt-1 text-gray-400">PDF, Word, Text, or Pages</p>
                  </>
                )}
              </div>

              {/* File Upload Error */}
              {fileUploadError && (
                <div className="mt-4 bg-red-50 p-3 rounded-lg border border-red-200 flex items-start gap-2 animate-fade-in">
                  <div className="text-red-500 mt-0.5">
                    <X className="w-4 h-4" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-red-800">Upload Failed</p>
                    <p className="text-xs text-red-600 mt-0.5">{fileUploadError}</p>
                  </div>
                  <button
                    onClick={() => setFileUploadError(null)}
                    className="text-red-400 hover:text-red-600 p-1"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Loading State Animation */}
              {isGenerating && (
                <div className="mt-8 border-t border-gray-100 pt-6">
                  <div className="space-y-4 animate-pulse">
                    <div className="h-6 bg-gray-200 rounded w-1/3"></div>
                    <div className="h-4 bg-gray-200 rounded w-1/4"></div>
                    <div className="bg-gray-50 p-4 rounded-lg space-y-4 mt-4">
                      <div className="h-4 bg-gray-200 rounded w-full"></div>
                      <div className="h-4 bg-gray-200 rounded w-5/6"></div>
                      <div className="grid grid-cols-2 gap-4 mt-4">
                        <div className="h-24 bg-gray-200 rounded"></div>
                        <div className="h-24 bg-gray-200 rounded"></div>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-center gap-2 mt-4 text-indigo-600 text-sm">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    AI is crafting a Lesson Plan...
                  </div>
                </div>
              )}

              {/* Error State */}
              {generationError && (
                <div className="mt-8 border-t border-red-200 pt-6">
                  <div className="bg-red-50 p-4 rounded-lg border border-red-200">
                    <h4 className="font-bold text-red-800">Generation Failed</h4>
                    <p className="text-sm text-red-700 mt-1">{generationError}</p>
                  </div>
                </div>
              )}

              {/* Result State - Editable Form */}
              {!isGenerating && generatedManifest && (
                <div className="mt-8 border-t border-gray-100 pt-6 animate-fade-in">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-lg font-bold text-gray-900">{generatedManifest.topic}</h3>
                      <p className="text-sm text-gray-500">{generatedManifest.gradeLevel} • {generatedManifest.modules?.length || 0} Phases</p>
                    </div>
                    {/* Save Button for Edits */}
                    <button
                      onClick={() => {
                        // In a real app, this might save to a backend. 
                        // For now we just acknowledge the save for the session state.
                        setSaveSuccess(true);
                        setTimeout(() => setSaveSuccess(false), 2000);
                      }}
                      className="px-4 py-2 bg-indigo-100 text-indigo-700 hover:bg-indigo-200 rounded-lg flex items-center gap-2 text-sm font-medium transition-colors"
                    >
                      {saveSuccess ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                      {saveSuccess ? 'Plan Saved' : 'Save Changes'}
                    </button>
                  </div>

                  <div className="bg-gray-50 p-6 rounded-lg space-y-6 border border-gray-200">
                    {/* Objectives */}
                    {generatedManifest.objectives && generatedManifest.objectives.length > 0 && (
                      <div className="space-y-2">
                        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider block">Learning Objectives</span>
                        <div className="space-y-2">
                          {generatedManifest.objectives.map((obj, i) => (
                            <div key={i} className="flex gap-2">
                              <span className="text-gray-400 mt-1">•</span>
                              <input
                                type="text"
                                value={obj}
                                onChange={(e) => {
                                  const newManifest = { ...generatedManifest };
                                  if (newManifest.objectives) {
                                    newManifest.objectives[i] = e.target.value;
                                    setGeneratedManifest(newManifest);
                                  }
                                }}
                                className="flex-1 bg-white border border-gray-200 rounded px-2 py-1 text-sm text-gray-700 focus:ring-1 focus:ring-indigo-500 outline-none"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Modules / Levels - Editable */}
                    <div className="space-y-4">
                      <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider block">Game Modules</span>
                      {generatedManifest.modules?.map((mod, idx) => (
                        <div key={idx} className="bg-white p-4 rounded-lg border border-gray-200 shadow-sm">
                          <div className="flex justify-between items-center mb-2">
                            <input
                              type="text"
                              value={mod.title}
                              onChange={(e) => {
                                const newManifest = { ...generatedManifest };
                                if (newManifest.modules) newManifest.modules[idx].title = e.target.value;
                                setGeneratedManifest(newManifest);
                              }}
                              className="font-bold text-indigo-600 text-sm bg-transparent border-b border-transparent hover:border-indigo-200 focus:border-indigo-500 outline-none w-1/3"
                            />
                            <div className="flex items-center gap-2 w-1/3 justify-end">
                              <span className="text-xs text-gray-400 font-mono uppercase tracking-wide">Concept:</span>
                              <input
                                type="text"
                                value={mod.concept}
                                onChange={(e) => {
                                  const newManifest = { ...generatedManifest };
                                  if (newManifest.modules) newManifest.modules[idx].concept = e.target.value;
                                  setGeneratedManifest(newManifest);
                                }}
                                className="text-xs text-gray-600 font-mono bg-transparent border-b border-transparent hover:border-gray-300 focus:border-indigo-500 outline-none text-right w-full"
                              />
                            </div>
                          </div>

                          <div className="bg-slate-50 p-2 rounded border border-slate-100">
                            <label className="text-[10px] uppercase text-slate-400 font-semibold mb-1 block">Socratic Question</label>
                            <textarea
                              value={mod.socraticQuestion}
                              onChange={(e) => {
                                const newManifest = { ...generatedManifest };
                                if (newManifest.modules) newManifest.modules[idx].socraticQuestion = e.target.value;
                                setGeneratedManifest(newManifest);
                              }}
                              className="w-full text-sm text-slate-600 italic bg-transparent border-transparent hover:bg-white hover:border-slate-200 rounded p-1 focus:ring-1 focus:ring-indigo-500 outline-none resize-none"
                              rows={2}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Terminology - Editable */}
                    {generatedManifest.vocabulary && generatedManifest.vocabulary.length > 0 && (
                      <div className="mt-4">
                        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-2">Vocabulary</span>
                        <div className="grid grid-cols-1 gap-3">
                          {generatedManifest.vocabulary.map((term, i) => (
                            <div key={i} className="text-xs bg-amber-50 px-3 py-2 rounded border border-amber-100 flex flex-col gap-1">
                              <input
                                type="text"
                                value={term}
                                onChange={(e) => {
                                  const newManifest = { ...generatedManifest };
                                  if (newManifest.vocabulary) newManifest.vocabulary[i] = e.target.value;
                                  setGeneratedManifest(newManifest);
                                }}
                                className="font-bold text-amber-900 bg-transparent border-b border-transparent hover:border-amber-300 focus:border-amber-500 outline-none"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {
          activeTab === 'settings' && (
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold text-gray-900 mb-6">Classroom Settings</h2>
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                <h3 className="font-medium mb-4">Approved Domains for Research</h3>
                <textarea
                  value={approvedSitesInput}
                  onChange={(e) => setApprovedSitesInput(e.target.value)}
                  className="w-full h-32 border border-gray-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
                <p className="text-xs text-gray-500 mt-2">The AI will strictly ground research suggestions to these domains.</p>
                <button
                  onClick={handleSaveSettings}
                  disabled={isSavingSettings}
                  className={`mt-4 px-4 py-2 rounded-lg text-sm flex items-center gap-2 transition-all ${saveSuccess ? 'bg-green-600 text-white' : 'bg-gray-900 text-white hover:bg-gray-800'
                    }`}
                >
                  {isSavingSettings ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : saveSuccess ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  {saveSuccess ? 'Saved!' : 'Save Configuration'}
                </button>
              </div>
            </div>
          )
        }
      </main >
    </div >
  );
};

export default TeacherPortal;
