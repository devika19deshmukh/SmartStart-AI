"use client";

import React from 'react';
import Link from 'next/link';

const tiers = [
  {
    name: "Founder",
    price: "₹0",
    description: "For testing local concepts in Indore.",
    features: ["5 Strategy Sessions", "2km Geospatial Radius", "Standard AI Reasoning", "Community Support"],
    button: "Current Plan",
    featured: false
  },
  {
    name: "Pro Plus",
    price: "₹1,499",
    description: "For active builders scaling territory.",
    features: ["50 Strategy Sessions", "5km Deep Scan Radius", "Priority Llama 3.3 Access", "15% Marketplace Discount"],
    button: "Upgrade to Pro",
    featured: true
  },
  {
    name: "Dominance",
    price: "₹4,999",
    description: "For high-stakes commercial mastery.",
    features: ["Unlimited Sessions", "Full Pincode Saturation Maps", "Direct Expert Escrow", "Custom Gap Alerts"],
    button: "Contact Sales",
    featured: false
  }
];

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-[#DAD2BC] text-[#031927] py-24 px-10">
      <div className="max-w-7xl mx-auto text-center space-y-8">
        <h1 className="text-7xl font-serif tracking-tighter italic">Choose your <span className="text-[#A99985] not-italic font-light">Precision.</span></h1>
        <p className="text-xl font-light uppercase tracking-[0.4em] opacity-60">Neural Engine Subscription Tiers</p>

        <div className="grid lg:grid-cols-3 gap-10 pt-16">
          {tiers.map((tier, idx) => (
            <div 
              key={idx} 
              className={`p-12 rounded-[40px] flex flex-col justify-between transition-all duration-500 hover:scale-[1.02] ${
                tier.featured 
                ? 'bg-[#031927] text-[#DAD2BC] shadow-[0_50px_100px_-20px_rgba(0,0,0,0.4)]' 
                : 'bg-white/40 border border-white/20 backdrop-blur-xl'
              }`}
            >
              <div className="space-y-6">
                <div className="flex justify-between items-start">
                  <span className={`text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full border ${tier.featured ? 'border-[#A99985] text-[#A99985]' : 'border-[#031927]/20 text-[#031927]/50'}`}>
                    {tier.name}
                  </span>
                </div>
                <h2 className="text-5xl font-serif">{tier.price}<span className="text-sm font-sans opacity-40">/mo</span></h2>
                <p className="text-sm opacity-60 leading-relaxed">{tier.description}</p>
                
                <div className="h-[1px] w-full bg-current opacity-10 my-8"></div>
                
                <ul className="space-y-4 text-left">
                  {tier.features.map((f, i) => (
                    <li key={i} className="flex items-center gap-3 text-xs font-bold uppercase tracking-widest">
                      <div className={`w-1.5 h-1.5 rounded-full ${tier.featured ? 'bg-[#A99985]' : 'bg-[#031927]'}`}></div>
                      {f}
                    </li>
                  ))}
                </ul>
              </div>

              <button className={`mt-12 w-full py-5 rounded-2xl font-black text-[10px] uppercase tracking-[0.3em] transition-all active:scale-95 ${
                tier.featured 
                ? 'bg-[#DAD2BC] text-[#031927] hover:bg-white' 
                : 'bg-[#031927] text-white hover:bg-[#A99985]'
              }`}>
                {tier.button}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}