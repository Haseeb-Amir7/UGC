"use client";
import { Pricing } from "@/components/Landing";

export default function PricingPage() {
  return <main className="page pricing-page"><Pricing onStart={() => { window.location.href = "/"; }} /></main>;
}
