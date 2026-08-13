"use client";

import React, { useEffect, useState } from 'react';
import { getOpenLeads, claimLead } from "@/app/actions/analyze";
import Link from 'next/link';

export default function AdminLeadsPage() {
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadLeads = async () => {
    setLoading(true);
    const res = await getOpenLeads();
    if (res.success) {
      setLeads(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadLeads();
  }, []);

  const handleClaim = async (id: string) => {
    const res = await claimLead(id);
    if (res.success) {
      alert("Project Claimed! You are now the assigned expert.");
      loadLeads();
    }
  };

  const totalValue = leads.reduce((acc, curr) => acc + (curr.lead_value || 0), 0);
  const openLeadsCount = leads.filter(l => l.status === 'open').length;

  return (
    <div className="min-h-screen bg-[#031927] text-[#DAD2BC] selection:bg-[#A99985]/30 font-sans">
      
      {/* 1. HEADER */}
      <header className="border-b border-[#DAD2BC]/10 px-12 py-10 flex justify-between items-end">
        <div className="space-y-2">
          <p className="text-[10px] font-black uppercase tracking-[0.5em] text-[#A99985]">Intelligence Control</p>
          <h1 className="text-5xl font-serif italic">Lead <span className="not-italic text-[#DAD2BC]">Vault.</span></h1>
        </div>
        
        <div className="flex gap-12 text-right">
          <div>
            <p className="text-[9px] uppercase tracking-widest text-[#A99985] mb-1">Open Gaps</p>
            <p className="text-3xl font-serif">{openLeadsCount}</p>
          </div>
          <div>
            <p className="text-[9px] uppercase tracking-widest text-[#A99985] mb-1">Pipeline Value</p>
            <p className="text-3xl font-serif">₹{totalValue.toLocaleString()}</p>
          </div>
        </div>
      </header>

      {/* 2. MAIN CONTENT */}
      <main className="p-12">
        {loading ? (
          <div className="flex items-center gap-3 opacity-50">
            <div className="w-2 h-2 bg-[#A99985] rounded-full animate-pulse" />
            <p className="text-xs uppercase tracking-widest">Decrypting Market Data...</p>
          </div>
        ) : (
          <div className="grid gap-6">
            {leads.map((lead) => (
              <div 
                key={lead.id} 
                className="group relative bg-white/5 border border-[#DAD2BC]/10 p-10 rounded-[40px] flex flex-col md:flex-row justify-between items-start md:items-center hover:bg-white/[0.08] transition-all duration-500 hover:border-[#A99985]/40"
              >
                <div className={`absolute left-0 top-1/2 -translate-y-1/2 w-1 h-12 rounded-r-full transition-all ${lead.status === 'open' ? 'bg-[#A99985]' : 'bg-white/20'}`} />

                <div className="space-y-4 max-w-2xl">
                  <div className="flex items-center gap-4">
                    <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${
                      lead.status === 'open' 
                      ? 'border-green-500/40 text-green-400 bg-green-500/5' 
                      : 'border-[#DAD2BC]/20 text-[#DAD2BC]/40'
                    }`}>
                      {lead.status}
                    </span>
                    <p className="text-[10px] uppercase tracking-[0.2em] text-[#A99985] font-bold">Ref: {lead.id.slice(0, 8)}</p>
                  </div>
                  
                  <div>
                    <h3 className="text-2xl font-serif tracking-tight leading-tight">{lead.reports?.query_text}</h3>
                    <p className="text-sm text-[#DAD2BC]/40 mt-2 font-light tracking-wide italic">Requested by: {lead.user_email}</p>
                  </div>
                </div>

                <div className="mt-8 md:mt-0 text-right space-y-6">
                  <div className="space-y-1">
                    <p className="text-[10px] uppercase tracking-widest text-[#A99985]">Consultation Fee</p>
                    <p className="text-4xl font-serif text-white">₹{lead.lead_value || 500}</p>
                  </div>

                  {lead.status === 'open' ? (
                    <button 
                      onClick={() => handleClaim(lead.id)}
                      className="bg-[#DAD2BC] text-[#031927] px-10 py-4 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] hover:bg-white hover:scale-105 transition-all shadow-2xl active:scale-95"
                    >
                      Secure Lead
                    </button>
                  ) : (
                    <div className="flex flex-col items-end">
                      <p className="text-[10px] font-bold text-[#A99985] uppercase tracking-widest">Locked to Expert</p>
                      <p className="text-[9px] opacity-40 truncate w-32">{lead.assigned_expert_email}</p>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {leads.length === 0 && (
              <div className="py-20 text-center border-2 border-dashed border-[#DAD2BC]/5 rounded-[50px]">
                <p className="text-[#A99985] font-serif italic text-xl opacity-40">The vault is currently empty.</p>
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="px-12 py-12 flex justify-start">
        <Link href="/dashboard" className="text-[10px] font-black uppercase tracking-[0.4em] text-[#A99985] hover:text-white transition-colors">
          ← Return to Command Center
        </Link>
      </footer>
    </div>
  );
}