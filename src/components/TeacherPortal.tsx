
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
        const sites = approvedSitesInput.split('\n').filter(s => s.trim().length > 0);
        manifest.approvedSites = sites.length > 0 ? sites : manifest.approvedSites;

        setGeneratedManifest(manifest);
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
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-8">
        {activeTab === 'dashboard' && (
          <div className="space-y-8">
            <header className="flex justify-between items-center">
              <h2 className="text-2xl font-bold text-gray-900">Class Performance Dashboard</h2>
              <div className="flex gap-3">
                <button className="px-3 py-1.5 bg-white border border-gray-300 text-gray-700 rounded-md text-sm font-medium hover:bg-gray-50 shadow-sm flex items-center gap-2">
                  <Loader2 className="w-3 h-3 text-green-500 animate-pulse" /> Live Monitoring
                </button>
                <div className="text-sm text-gray-500 self-center">Last updated: Just now</div>
              </div>
            </header>

            {/* Live Sentiment Grid */}
            <div className="bg-gradient-to-r from-indigo-900 to-purple-900 p-6 rounded-xl text-white shadow-lg relative overflow-hidden">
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

              <div className="grid grid-cols-2 md:grid-cols-5 gap-4 relative z-10">
                {MOCK_STUDENTS.map(student => {
                  // Mock random sentiment for visualization since we don't have real live data yet
                  const sentiments = ['engaged', 'engaged', 'engaged', 'bored', 'frustrated', 'excited'];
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
            <header>
              <h2 className="text-2xl font-bold text-gray-900">AI Lesson Architect</h2>
              <p className="text-gray-500">Upload a plan or start with a topic to generate an interactive adventure.</p>
            </header>

            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Lesson Topic</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={topicInput}
                    onChange={(e) => setTopicInput(e.target.value)}
                    placeholder="e.g., The French Revolution, Plate Tectonics, Fractions"
                    className="flex-1 rounded-lg border-gray-300 border px-4 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                  />
                  <button
                    onClick={handleGenerate}
                    disabled={isGenerating || (!topicInput && !selectedFile)}
                    className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Creating...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Generate Manifest</span>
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
                    AI is crafting the adventure narrative...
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

              {/* Result State */}
              {!isGenerating && generatedManifest && (
                <div className="mt-8 border-t border-gray-100 pt-6 animate-fade-in">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-lg font-bold text-gray-900">{generatedManifest.topic}</h3>
                      <p className="text-sm text-gray-500">{generatedManifest.gradeLevel} • {generatedManifest.modules?.length || 0} Modules</p>
                    </div>
                    {!isSessionUnlocked ? (
                      <button
                        onClick={() => onUnlockSession(generatedManifest)}
                        className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center gap-2 shadow-sm"
                      >
                        <Unlock className="w-4 h-4" /> Unlock for Students
                      </button>
                    ) : (
                      <button disabled className="px-4 py-2 bg-gray-100 text-gray-500 rounded-lg flex items-center gap-2 cursor-default">
                        <Play className="w-4 h-4" /> Session Active
                      </button>
                    )}
                  </div>

                  <div className="bg-gray-50 p-4 rounded-lg space-y-4">
                    <div>
                      <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Narrative Hook</span>
                      <p className="text-gray-700 mt-1 italic">"{generatedManifest.narrativeHook}"</p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {generatedManifest.modules?.map((mod, idx) => (
                        <div key={idx} className="bg-white p-3 rounded border border-gray-200">
                          <div className="font-medium text-indigo-600 mb-1">{mod.title}</div>
                          <div className="text-xs text-gray-500">{mod.concept}</div>
                        </div>
                      ))}
                    </div>

                    {generatedManifest.standards && generatedManifest.standards.length > 0 && (
                      <div className="mt-4">
                        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Curriculum Standards</span>
                        <div className="flex flex-wrap gap-2 mt-2">
                          {generatedManifest.standards.map((std, i) => (
                            <span key={i} className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded border border-purple-200">{std}</span>
                          ))}
                        </div>
                      </div>
                    )}

                    {generatedManifest.vocabulary && generatedManifest.vocabulary.length > 0 && (
                      <div className="mt-4">
                        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Key Vocabulary</span>
                        <div className="flex flex-wrap gap-2 mt-2">
                          {generatedManifest.vocabulary.map((word, i) => (
                            <span key={i} className="text-xs bg-amber-100 text-amber-800 px-2 py-1 rounded border border-amber-200">{word}</span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {generatedManifest.approvedSites?.length > 0 && (
                    <div>
                      <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Approved Resources</span>
                      <div className="flex flex-wrap gap-2 mt-2">
                        {generatedManifest.approvedSites.map((site, i) => (
                          <span key={i} className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">{site}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )
        }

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
