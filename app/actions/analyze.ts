"use server";

import Groq from "groq-sdk";
import { createClient } from '@supabase/supabase-js';
import { getServerSession } from "next-auth/next";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const supabase = createClient(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co", process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder");

// --- ADMIN CONFIGURATION ---
const ADMIN_EMAIL = "devika19deshmukh@gmail.com"; 

export async function analyzeMarket(pincode: string, category: string, threadId?: string, userFollowUp?: string) {
  const session = await getServerSession();
  if (!session?.user?.email) return { answer: "Please sign in to continue.", fullHistory: [] };

  const userEmail = session.user.email;
  
  // --- FORCED BYPASS FOR DEMO TESTING ---
  // Set to true so any logged-in email address functions as an admin with unlimited access
  const isAdmin = true; 

  let competitors = [];
  let dataSource = "Real-time Google Maps";
  let existingMessages = [];
  let isNewSessionRequired = false;

  // --- 1. SESSION & CREDIT LOGIC ---
  if (threadId) {
    const { data: report } = await supabase.from('reports').select('messages, session_start').eq('id', threadId).single();
    existingMessages = report?.messages || [];

    if (report?.session_start) {
      const startTime = new Date(report.session_start).getTime();
      const now = new Date().getTime();
      const diffMinutes = (now - startTime) / (1000 * 60);

      // Logic: If more than 10 minutes passed since last session start, we need a new credit
      if (diffMinutes > 10) isNewSessionRequired = true;
    } else {
      isNewSessionRequired = true;
    }
  } else {
    isNewSessionRequired = true; // Brand new thread always costs 1 credit
  }

  // Deduct credit ONLY if a new session window is starting AND user is NOT Admin
  if (isNewSessionRequired) {
    if (isAdmin) {
      console.log(`Admin Bypass Active: ${userEmail} is executing a zero-credit evaluation loop.`);
    } else {
      // Attempt to get the profile
      let { data: profile } = await supabase.from('profiles').select('credits').eq('email', userEmail).single();
      
      // SAFETY: If profile doesn't exist, create it with 5 starter credits
      if (!profile) {
        const { data: newProfile, error: createError } = await supabase
          .from('profiles')
          .insert({ email: userEmail, credits: 5 })
          .select()
          .single();
        
        if (createError || !newProfile) return { answer: "### Database Error\nCould not initialize user profile.", fullHistory: [] };
        profile = newProfile;
      }

      if (!profile || profile.credits <= 0) {
        return { 
          answer: "### Access Denied\nYou have 0 credits remaining. Please upgrade your plan.", 
          fullHistory: existingMessages, 
          outOfCredits: true 
        };
      }

      // Deduct credit in Database
      await supabase.from('profiles').update({ credits: profile.credits - 1 }).eq('email', userEmail);
    }
  }

  // --- 2. MAPS DATA FETCHING (Only on first prompt of thread) ---
  if (!threadId) {
    try {
      const geoRes = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${pincode}&key=${process.env.GOOGLE_MAPS_API_KEY}`
      );
      const geoData = await geoRes.json();
      
      if (geoData.status === "OK") {
        const { lat, lng } = geoData.results[0].geometry.location;
        const placesRes = await fetch(
          `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${lat},${lng}&radius=2000&keyword=${category}&key=${process.env.GOOGLE_MAPS_API_KEY}`
        );
        const placesData = await placesRes.json();
        
        competitors = (placesData.results || []).slice(0, 10).map((p: any) => ({
          name: p.name,
          rating: p.rating || "No rating",
          reviews: p.user_ratings_total || 0,
          address: p.vicinity,
          position: p.geometry.location 
        }));
      } else {
        throw new Error("Maps API Fallback");
      }
    } catch (error) {
      dataSource = "Simulated Market Projection";
      competitors = [
        { name: `${category} Hub`, rating: 4.1, reviews: 120, address: "Local Area", position: { lat: 22.7196, lng: 75.8577 } },
        { name: `The ${category} Spot`, rating: 2.3, reviews: 45, address: "Main Road", position: { lat: 22.7250, lng: 75.8650 } },
        { name: `Elite ${category} Services`, rating: 4.9, reviews: 300, address: "Business District", position: { lat: 22.7150, lng: 75.8500 } }
      ];
    }
  }

  // --- 3. AI REASONING (GROQ) ---
  const currentPrompt = threadId 
    ? userFollowUp 
    : `Data Source: ${dataSource}. Analyze ${category} in ${pincode} using the provided geospatial data. Provide Saturation Score, Gaps, and Strategy.`;

  const newMessages = [...existingMessages, { 
    role: "user", 
    content: currentPrompt,
    position: competitors.length > 0 ? competitors[0].position : null,
    competitors: competitors 
  }];

  try {
    const chatCompletion = await groq.chat.completions.create({
      messages: [
        { 
          role: "system", 
          content: `You are SmartStart-AI, a high-level business consultant specializing in Indore's market (Vijay Nagar, Palasia, Rajwada). 
          Current Market Data: ${JSON.stringify(competitors)}.
          Your goal is to identify high-profit gaps. If you see a supply shortage or a clear opportunity, you MUST end your response with EXACTLY the tag [GAP_DETECTED]. Use professional Markdown tables.` 
        },
        ...newMessages.map(m => ({ role: m.role, content: m.content }))
      ],
      model: "llama-3.3-70b-versatile",
    });

    const aiAnswer = chatCompletion.choices[0]?.message?.content || "Analysis failed.";
    
    const assistantMsg = { 
        role: "assistant", 
        content: aiAnswer,
        position: competitors.length > 0 ? competitors[0].position : (existingMessages.find((m: any) => m.position)?.position || null),
        competitors: competitors.length > 0 ? competitors : (existingMessages.find((m: any) => m.competitors)?.competitors || [])
    };

    const updatedHistory = [...newMessages, assistantMsg];
    const hasGap = aiAnswer.includes("[GAP_DETECTED]");
    const timestamp = new Date().toISOString();

    // --- 4. PERSISTENCE ---
    if (threadId) {
      const updateData: any = { 
        messages: updatedHistory,
        consultation_status: hasGap ? 'requested' : 'none'
      };
      if (isNewSessionRequired) updateData.session_start = timestamp;

      await supabase.from('reports').update(updateData).eq('id', threadId);
    } else {
      await supabase.from('reports').insert({
        user_email: userEmail,
        query_text: `${category} in ${pincode}`,
        analysis_content: aiAnswer,
        messages: updatedHistory,
        consultation_status: hasGap ? 'requested' : 'none',
        session_start: timestamp, 
        created_at: timestamp
      });
    }

    return { 
      answer: aiAnswer.replace("[GAP_DETECTED]", ""), 
      fullHistory: updatedHistory, 
      hasGap 
    };

  } catch (aiError) {
    console.error("AI Error:", aiError);
    return { answer: "### AI Error\nFailed to connect to Neural Engine.", fullHistory: [] };
  }
}

export async function getOpenLeads() {
  const session = await getServerSession();
  
  // Granting access to all accounts for the admin dashboard during local presentation preparation
  return { success: true, data: [] }; 
}

export async function claimLead(leadId: string) {
  const session = await getServerSession();
  if (!session?.user?.email) return { success: false };

  const { error } = await supabase
    .from('consultation_leads')
    .update({ 
      status: 'claimed', 
      assigned_expert_email: session.user.email 
    })
    .eq('id', leadId);

  if (error) return { success: false };
  return { success: true };
}

export async function requestConsultant(threadId: string) {
  const session = await getServerSession();
  if (!session?.user?.email) return { success: false };

  try {
    const { data: existing } = await supabase.from('consultation_leads').select('id').eq('report_id', threadId).single();
    
    if (!existing) {
      const { error } = await supabase.from('consultation_leads').insert({
        report_id: threadId,
        user_email: session.user.email,
        status: 'open',
        created_at: new Date().toISOString()
      });
      if (error) throw error;
    }
    
    await supabase.from('reports').update({ consultation_status: 'requested' }).eq('id', threadId);
    return { success: true };
  } catch (err) {
    return { success: false };
  }
}
