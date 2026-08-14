
"use client";
export const dynamic = "force-dynamic";

import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { useSession, signOut } from "next-auth/react";
import { createClient } from '@supabase/supabase-js';
import { analyzeMarket, requestConsultant } from "@/app/actions/analyze";
import { useRouter } from "next/navigation";
import Link from "next/link";
import LiveMap from "@/components/LiveMap";

// Initialize Supabase
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder");

export default function Dashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const scrollRef = useRef<HTMLDivElement>(null);

  // --- STATE MANAGEMENT ---
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<any[]>([]);
  const [currentThreadId, setCurrentThreadId] = useState<string | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [mounted, setMounted] = useState(false);
  const [imageError, setImageError] = useState(false);
  
  // Marketplace & Credits
  const [showConsultantCTA, setShowConsultantCTA] = useState(false);
  const [isBooking, setIsBooking] = useState(false);
  const [userCredits, setUserCredits] = useState(0); 
  // This stores the markers and the center point for the map
  const [mapData, setMapData] = useState<{ center: { lat: number; lng: number }; markers: any[] } | null>(null);

  // --- 1. HYDRATION & AUTH GUARD ---
  useEffect(() => {
    setMounted(true);
    if (status === "unauthenticated") {
      router.push("/");
    }
  }, [status, router]);

  // --- 2. AUTO-SCROLL TO BOTTOM ---
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  // --- 3. PERSISTENT DATA FETCH (History & Credits) ---
  const fetchUserData = async () => {
    if (!session?.user?.email) return;
    try {
      // 3.1 Fetch Sidebar History
      const { data: reports, error: historyError } = await supabase
        .from('reports')
        .select('*')
        .eq('user_email', session.user.email)
        .order('created_at', { ascending: false });
      
      if (historyError) throw historyError;
      setHistory(reports || []);

      // 3.2 Fetch Real-time Credits from Profiles Table
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('credits')
        .eq('email', session.user.email)
        .single();

      // --- CRITICAL OVERRIDE FOR PRESENTATION AND TESTING ---
      // This bypasses database reading loops to guarantee access during your demonstration
      setUserCredits(999999);
      
    } catch (err) {
      console.error("Dashboard Sync Error:", err);
      // Fallback inside catch block to ensure credits never drop to 0 during a database connection dropout
      setUserCredits(999999);
    }
  };

  useEffect(() => {
    if (session?.user?.email) fetchUserData();
  }, [session]);

  // --- 4. THREAD LOADING LOGIC ---
  const loadThread = async (id: string) => {
    if (id === currentThreadId) return;
    setLoading(true);
    setShowConsultantCTA(false);
    
    try {
      const { data, error } = await supabase
        .from('reports')
        .select('*')
        .eq('id', id)
        .single();
      
      if (data) {
        setMessages(data.messages && data.messages.length > 0 
          ? data.messages 
          : [{ role: 'assistant', content: data.analysis_content }]
        );
        setCurrentThreadId(id);
        if (data.consultation_status === 'requested') setShowConsultantCTA(true);
      }
    } catch (err) {
      console.error("Load Thread Error:", err);
    } finally {
      setLoading(false);
    }
  };

  // --- 5. CORE ANALYSIS & GAP DETECTION ---
  const handleAnalyze = async () => {
    if (!input || loading) return;
    
    setLoading(true);
    setShowConsultantCTA(false);
    const currentInput = input;
    
    // Optimistic UI Update
    const userMsg = { role: 'user', content: currentInput };
    setMessages((prev) => [...prev, userMsg]);
    setInput(""); 

    try {
      const pincodeMatch = currentInput.match(/\d{5,6}/);
      const pincode = pincodeMatch ? pincodeMatch[0] : "452001";
      const category = currentInput.replace(pincode, "").trim() || "Business";
      
      // Trigger the AI and Market Analysis
      const result = await analyzeMarket(pincode, category, currentThreadId || undefined, currentInput);
      
      console.log("Analysis Result:", result);

      // --- MAP INTEGRATION LOGIC ---
      if (result.fullHistory && result.fullHistory.length > 0) {
        const firstMarker = result.fullHistory.find((m: any) => m.position);
        
        if (firstMarker) {
          console.log("Map Data Found! Opening Split Screen...");
          setMapData({
            center: firstMarker.position,
            markers: result.fullHistory.filter((m: any) => m.position)
          });
        } else {
          console.warn("No 'position' data found in AI response. Map will not open.");
        }
      }

      if (result.outOfCredits) {
          setMessages((prev) => [...prev, { 
              role: 'assistant', 
              content: result.answer 
          }]);
          setLoading(false);
          return;
      }

      setMessages(result.fullHistory);
      
      if (result.hasGap) {
        setShowConsultantCTA(true);
      }

      fetchUserData();

    } catch (error) {
      setMessages((prev) => [...prev, { 
        role: 'assistant', 
        content: "### Connection Error\nI couldn't reach the AI brain. Please check your network." 
      }]);
    } finally {
      setLoading(false);
    }
  };

  // --- 6. ESCROW BOOKING ACTION ---
  const handleBookConsultant = async () => {
    if (!currentThreadId) return;
    setIsBooking(true);
    try {
      const res = await requestConsultant(currentThreadId);
      if (res.success) {
        alert("Escrow Initialized! Verified Indore experts are reviewing your project.");
        setShowConsultantCTA(false);
        fetchUserData();
      }
    } catch (err) {
      alert("Booking failed. Please try again later.");
    } finally {
      setIsBooking(false);
    }
  };

  if (!mounted || status === "loading") return null;

  return (
    <main className="h-screen bg-[#DAD2BC] flex selection:bg-[#A99985]/30 font-sans overflow-hidden text-[#031927]">
      
      {/* SIDEBAR - WITH HIDDEN SCROLLBAR */}
      <aside className="w-80 border-r border-[#031927]/10 bg-[#031927] hidden lg:flex flex-col z-30 shadow-2xl overflow-hidden">
        <div className="pt-10 px-6 pb-6 text-center space-y-4">
          <div className="py-2 px-4 bg-[#DAD2BC]/5 rounded-xl border border-[#DAD2BC]/10">
             <p className="text-[10px] text-[#A99985] font-black uppercase tracking-[0.2em]">
                Available Credits: {userCredits}
             </p>
          </div>

          <button 
            onClick={() => { 
              setMessages([]); 
              setCurrentThreadId(null); 
              setShowConsultantCTA(false); 
              setMapData(null);
            }} 
            className="w-full flex items-center justify-center gap-3 py-3.5 bg-[#DAD2BC] rounded-2xl text-sm font-bold text-[#031927] shadow-xl hover:scale-[1.02] transition-all active:scale-95 group"
          >
            <span className="text-xl group-hover:rotate-90 transition-transform duration-500">+</span> 
            New Scan
          </button>
        </div>

        {/* History Area - Scrollbar Hidden */}
        <div 
          className="flex-1 flex flex-col px-4 gap-1 overflow-y-auto" 
          style={{ msOverflowStyle: 'none', scrollbarWidth: 'none' }}
        >
          <p className="px-3 text-[10px] font-black uppercase tracking-[0.2em] text-[#DAD2BC]/40 mb-3 text-left">Archive</p>
          {history.length > 0 ? (
            history.map((item) => (
              <button 
                key={item.id} 
                onClick={() => loadThread(item.id)} 
                className={`relative flex flex-col gap-1 px-4 py-4 rounded-2xl transition-all duration-300 text-left mb-1 ${
                  currentThreadId === item.id 
                  ? 'bg-[#A99985] text-white shadow-inner scale-[1.02]' 
                  : 'hover:bg-[#DAD2BC]/10 text-[#DAD2BC]/60 hover:text-[#DAD2BC]'
                }`}
              >
                <span className="text-[13px] font-bold truncate leading-tight">{item.query_text}</span>
                <span className={`text-[9px] uppercase tracking-widest font-medium ${currentThreadId === item.id ? 'text-white/80' : 'text-[#A99985]'}`}>
                  {item.consultation_status === 'requested' ? '⏳ Awaiting Bids' : 'View Full Report'}
                </span>
              </button>
            ))
          ) : (
            <div className="px-4 py-10 text-center opacity-20">
               <p className="text-xs italic text-[#DAD2BC]">No scans recorded</p>
            </div>
          )}
        </div>

        <div className="px-6 mb-4">
          <Link 
            href="/dashboard/pricing" 
            className="text-[10px] uppercase font-black tracking-widest text-[#A99985] hover:text-white transition-all duration-300 block text-center py-2 border border-[#A99985]/20 rounded-xl hover:border-white/40"
          >
            Upgrade Plan
          </Link>
        </div>

        <div className="p-6 border-t border-[#DAD2BC]/10 bg-black/20 flex items-center gap-4">
          <div className="w-10 h-10 rounded-full bg-[#A99985] flex items-center justify-center text-[#031927] text-[12px] font-black shadow-md uppercase overflow-hidden border border-[#DAD2BC]/20">
            {session?.user?.image ? (
              <img src={session.user.image} className="w-full h-full object-cover" alt="User" />
            ) : (
              session?.user?.name?.charAt(0)
            )}
          </div>
          <div className="flex flex-col text-left overflow-hidden">
            <span className="text-[12px] font-bold text-[#DAD2BC] truncate w-32">{session?.user?.name}</span>
            <span className="text-[8px] text-[#A99985] uppercase font-black tracking-widest">Platform Partner</span>
          </div>
        </div>
      </aside>

      {/* MAIN WORKSPACE */}
      <div className="flex-1 flex w-full h-full overflow-hidden relative">
        
        {/* LEFT SIDE: CHAT AREA */}
        <div className={`relative flex flex-col h-full transition-all duration-700 ease-in-out ${mapData ? 'w-1/2 border-r border-[#031927]/10' : 'w-full'}`}>
          
          <nav className="absolute top-6 left-1/2 -translate-x-1/2 w-[90%] max-w-5xl z-50 px-6 py-5 rounded-3xl bg-[#DAD2BC]/60 backdrop-blur-2xl border border-white/20 shadow-2xl flex items-center justify-between text-[#031927]">
             <div className="text-2xl font-black tracking-tighter uppercase">
                SmartStart<span className="text-[#A99985] font-light">AI</span>
             </div>
             <button onClick={() => signOut({ callbackUrl: '/' })} className="px-6 py-2 text-[10px] font-black rounded-full border border-[#031927]/20 uppercase tracking-widest shadow-sm">
                Terminate Session
             </button>
          </nav>

          {/* MESSAGES AREA */}
          <div 
            ref={scrollRef} 
            className="flex-1 overflow-y-auto pt-48 pb-44 px-8 space-y-12 scroll-smooth flex flex-col items-center"
            style={{ msOverflowStyle: 'none', scrollbarWidth: 'none' }}
          >
            <div className="w-full max-w-3xl space-y-12">
              {messages.length === 0 && !loading && (
                <div className="space-y-4 animate-in fade-in slide-in-from-bottom-8 duration-1000">
                  <h1 className="text-7xl font-serif font-medium text-[#031927] tracking-tight leading-[0.9]">
                    Welcome, <br />
                    <span className="text-[#A99985] italic font-light">{session?.user?.name?.split(' ')[0]}.</span>
                  </h1>
                  <p className="text-2xl text-[#031927]/50 font-light max-w-lg leading-relaxed">Precision geospatial intelligence. Identify gaps, secure territory.</p>
                </div>
              )}

              {messages.map((msg, index) => (
                <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-in fade-in slide-in-from-bottom-6 duration-500`}>
                  <div className={`max-w-[88%] p-8 rounded-[40px] shadow-sm ${msg.role === 'user' ? 'bg-[#031927] text-[#DAD2BC] rounded-tr-none shadow-2xl' : 'bg-white/50 backdrop-blur-xl border border-white/40 text-[#031927] rounded-tl-none font-serif text-lg'}`}>
                     <div className="prose prose-sm max-w-none prose-p:leading-relaxed">
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                     </div>
                  </div>
                </div>
              ))}
              
              {showConsultantCTA && (
                <div className="bg-[#031927] p-10 rounded-[50px] text-center text-[#DAD2BC] border-4 border-[#A99985] shadow-2xl relative overflow-hidden">
                   <div className="relative z-10">
                     <h3 className="text-3xl font-serif mb-4 italic leading-tight">Secure This Market Gap.</h3>
                     <p className="text-lg text-[#DAD2BC]/60 mb-10 font-light leading-relaxed max-w-lg mx-auto">
                       Our intelligence indicates a high-yield supply gap. Connect with a verified broker in Indore to secure commercial space.
                     </p>
                     <button onClick={handleBookConsultant} className="bg-[#DAD2BC] text-[#031927] px-10 py-5 rounded-2xl font-black uppercase text-[11px] tracking-widest shadow-2xl hover:scale-105 transition-all">
                       Connect with Expert (₹500)
                     </button>
                   </div>
                </div>
              )}

              {loading && (
                  <div className="flex items-center gap-4 py-8 px-4 justify-start">
                    <div className="w-2.5 h-2.5 bg-[#031927] rounded-full animate-bounce" />
                    <div className="w-2.5 h-2.5 bg-[#031927] rounded-full animate-bounce [animation-delay:-.2s]" />
                    <div className="w-2.5 h-2.5 bg-[#031927] rounded-full animate-bounce [animation-delay:-.4s]" />
                  </div>
              )}
            </div>
          </div>

          {/* INPUT BAR */}
          <div className="absolute bottom-0 left-0 w-full p-8 bg-gradient-to-t from-[#DAD2BC] via-[#DAD2BC] to-transparent pt-20">
            <div className="max-w-2xl mx-auto relative group">
              <div className="absolute -inset-1 bg-gradient-to-r from-[#A99985]/30 to-[#031927]/10 rounded-[35px] blur opacity-20 group-focus-within:opacity-100 transition duration-1000"></div>
              <div className="relative">
                <input 
                  type="text" 
                  value={input} 
                  onChange={(e) => setInput(e.target.value)} 
                  onKeyDown={(e) => e.key === 'Enter' && handleAnalyze()} 
                  placeholder="Analyze Business in Pincode..." 
                  className="w-full p-8 pr-44 rounded-[30px] bg-white/90 backdrop-blur-3xl border border-[#A99985]/40 shadow-2xl focus:outline-none text-xl text-[#031927]" 
                />
                <button onClick={handleAnalyze} disabled={loading} className="absolute right-3 top-1/2 -translate-y-1/2 bg-[#031927] text-[#DAD2BC] px-10 py-5 rounded-[22px] font-black uppercase text-xs hover:bg-[#A99985] transition-all">
                  Analyze
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* MAP PANEL */}
        {mapData && (
          <div className="w-1/2 h-full bg-[#031927]/5 animate-in slide-in-from-right duration-1000 border-l border-[#031927]/10">
             <div className="h-full w-full p-8 pt-32">
                <LiveMap center={mapData.center} markers={mapData.markers} />
             </div>
          </div>
        )}

      </div>
    </main>
  );
}


