import React, { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';

// ==========================================
// CONFIGURATION (Replace with your live keys)
// ==========================================
const SUPABASE_URL = 'https://ejqzzzcqvtfrgxzctspy.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_sCdklD9NhtL-pvv1D5b4jQ_KRtpHRMQ';
const OPENAI_API_KEY = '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';
const PAYPAL_PAYMENT_LINK = 'https://www.paypal.com/ncp/payment/L9L4D6Y4DV9RA';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Mock Papers Database (In production, load these from Supabase tables)
const INITIAL_PAPERS = [
  { id: '1', title: 'Mathematics Paper 1 (NSC / CAPS)', year: '2023', region: 'South Africa', grade: 'Grade 12', fileUrl: 'https://example.com/math-p1-2023.pdf' },
  { id: '2', title: 'Physical Sciences Paper 2 (Chemistry)', year: '2023', region: 'South Africa', grade: 'Grade 12', fileUrl: 'https://example.com/physics-p2-2023.pdf' },
  { id: '3', title: 'IGCSE Physics Paper 4', year: '2022', region: 'Cambridge (UK)', grade: 'O-Level', fileUrl: 'https://example.com/igcse-physics-2022.pdf' },
  { id: '4', title: 'AP Chemistry Practice Exam', year: '2023', region: 'USA', grade: 'AP', fileUrl: 'https://example.com/ap-chem-2023.pdf' },
];

export default function PaperVaultApp() {
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [credits, setCredits] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRegion, setSelectedRegion] = useState('All');
  const [papers, setPapers] = useState(INITIAL_PAPERS);

  // AI Assistant state
  const [questionText, setQuestionText] = useState('');
  const [aiExplanation, setAiExplanation] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  // Check auth session
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setUser(session.user);
        fetchCredits(session.user.id);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session) fetchCredits(session.user.id);
    });

    return () => authListener.subscription.unsubscribe();
  }, []);

  // Filter papers locally
  useEffect(() => {
    let filtered = INITIAL_PAPERS;
    if (selectedRegion !== 'All') {
      filtered = filtered.filter(p => p.region.toLowerCase().includes(selectedRegion.toLowerCase()));
    }
    if (searchQuery) {
      filtered = filtered.filter(p => p.title.toLowerCase().includes(searchQuery.toLowerCase()));
    }
    setPapers(filtered);
  }, [searchQuery, selectedRegion]);

  // Fetch download credits
  const fetchCredits = async (userId) => {
    const { data, error } = await supabase.from('profiles').select('credits').eq('id', userId).single();
    if (data) setCredits(data.credits);
    if (error && error.code === 'PGRST116') {
      await supabase.from('profiles').insert([{ id: userId, credits: 3 }]);
      setCredits(3);
    }
  };

  // Auth Handlers
  const handleSignUp = async () => {
    const { error } = await supabase.auth.signUp({ email, password });
    if (error) alert(error.message);
    else alert('Check your inbox for confirmation!');
  };

  const handleLogin = async () => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) alert(error.message);
  };

  const handleLogout = () => supabase.auth.signOut();

  // Paper Download Handler
  const handleDownload = async (paper) => {
    if (!user) return alert('Please sign in to download past papers!');
    if (credits <= 0) return alert('You are out of download credits! Top up via PayPal.');

    const newCredits = credits - 1;
    await supabase.from('profiles').update({ credits: newCredits }).eq('id', user.id);
    setCredits(newCredits);

    window.open(paper.fileUrl, '_blank');
  };

  // Direct OpenAI API Call for Memo Explainer
  const handleExplainQuestion = async () => {
    if (!questionText.trim()) return;
    setAiLoading(true);

    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o',
          messages: [
            {
              role: 'system',
              content: 'You are an expert tutor for PaperVault. Explain the step-by-step solution for the provided exam question clearly so a student can achieve full marks.'
            },
            { role: 'user', content: questionText }
          ],
          temperature: 0.5,
        }),
      });

      const data = await response.json();
      setAiExplanation(data.choices?.[0]?.message?.content || 'No explanation generated.');
    } catch (err) {
      alert('Error connecting to AI service.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white font-sans">
      {/* Header Bar */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur px-6 py-4 flex justify-between items-center sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="bg-blue-600 p-2 rounded-lg font-bold text-xl">📚</div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">PaperVault</h1>
            <p className="text-xs text-slate-400">Global Past Exam Papers & Memos</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {user ? (
            <div className="flex items-center gap-3">
              <span className="text-xs bg-blue-950 text-blue-400 border border-blue-800 px-3 py-1 rounded-full font-semibold">
                {credits} Downloads Left
              </span>
              <span className="text-xs text-slate-300 truncate max-w-[150px]">{user.email}</span>
              <button onClick={handleLogout} className="text-xs text-red-400 hover:underline">
                Log Out
              </button>
            </div>
          ) : (
            <span className="text-xs text-slate-400">Sign in to download papers</span>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6 grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Left Column: Search & Paper Archive */}
        <div className="md:col-span-2 space-y-6">
          {/* Search Bar */}
          <div className="bg-slate-900 p-4 rounded-xl border border-slate-800 flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              placeholder="Search subject or paper name (e.g. Mathematics P1)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 bg-slate-950 border border-slate-800 p-2.5 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
            />
            <select
              value={selectedRegion}
              onChange={(e) => setSelectedRegion(e.target.value)}
              className="bg-slate-950 border border-slate-800 p-2.5 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
            >
              <option value="All">All Curriculums</option>
              <option value="South Africa">South Africa (CAPS/IEB)</option>
              <option value="Cambridge">UK (Cambridge / IGCSE)</option>
              <option value="USA">USA (AP Exams)</option>
            </select>
          </div>

          {/* Past Papers List */}
          <div className="space-y-3">
            <h2 className="text-sm uppercase font-semibold text-slate-400 tracking-wider">
              Available Exam Resources
            </h2>

            {papers.map((paper) => (
              <div
                key={paper.id}
                className="bg-slate-900 p-4 rounded-xl border border-slate-800 flex items-center justify-between hover:border-slate-700 transition"
              >
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs bg-slate-800 text-blue-400 px-2 py-0.5 rounded font-medium">
                      {paper.region}
                    </span>
                    <span className="text-xs text-slate-500">{paper.grade} • {paper.year}</span>
                  </div>
                  <h3 className="font-semibold text-slate-100">{paper.title}</h3>
                </div>

                <button
                  onClick={() => handleDownload(paper)}
                  className="bg-blue-600 hover:bg-blue-500 text-white text-xs px-4 py-2 rounded-lg font-semibold transition"
                >
                  Download PDF (1 Credit)
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Account & AI Assistant */}
        <div className="space-y-6">
          {!user ? (
            <div className="bg-slate-900 p-5 rounded-xl border border-slate-800">
              <h3 className="font-semibold mb-3">Student Portal Login</h3>
              <input
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full p-2.5 mb-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
              />
              <input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full p-2.5 mb-3 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
              />
              <div className="flex gap-2">
                <button onClick={handleLogin} className="flex-1 bg-blue-600 py-2 rounded-lg text-xs font-semibold hover:bg-blue-500">
                  Log In
                </button>
                <button onClick={handleSignUp} className="flex-1 bg-slate-800 py-2 rounded-lg text-xs font-semibold hover:bg-slate-700">
                  Register
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-slate-900 p-5 rounded-xl border border-slate-800">
              <h3 className="font-semibold text-sm mb-1">Need More Downloads?</h3>
              <p className="text-xs text-slate-400 mb-4">
                Top up your download pack instantly with PayPal.
              </p>

              <a
                href={PAYPAL_PAYMENT_LINK}
                target="_blank"
                rel="noreferrer"
                className="block text-center w-full py-2.5 bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-bold text-xs rounded-lg transition"
              >
                Top Up Credits with PayPal ↗
              </a>
            </div>
          )}

          {/* AI Memo Assistant */}
          <div className="bg-slate-900 p-5 rounded-xl border border-slate-800">
            <h3 className="font-semibold text-sm mb-1">🤖 AI Memo Assistant</h3>
            <p className="text-xs text-slate-400 mb-3">
              Paste a question below for a step-by-step solution breakdown.
            </p>

            <textarea
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder="Paste question here (e.g. Solve for x: 2x² - 5x + 2 = 0)..."
              className="w-full h-24 p-3 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white mb-3 focus:outline-none focus:border-blue-500"
            />

            <button
              onClick={handleExplainQuestion}
              disabled={aiLoading}
              className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg transition disabled:opacity-50"
            >
              {aiLoading ? 'Analyzing Memo...' : 'Explain Solution'}
            </button>

            {aiExplanation && (
              <div className="mt-4 p-3 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-300 max-h-48 overflow-y-auto whitespace-pre-wrap">
                {aiExplanation}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
