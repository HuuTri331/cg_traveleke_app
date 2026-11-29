'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/common/HeaderCommon';
import Footer from '@/components/common/FooterCommon';

import LuxuryHero from '@/components/home/LuxuryHero';
import LuxuryHotelSearch from '@/components/hotel-shared/LuxuryHotelSearch';
import LuxuryTrustStrip from '@/components/home/LuxuryTrustStrip';
import LuxuryIntroSection from '@/components/home/LuxuryIntroSection';
import HotelDealsSection from '@/components/home/HotelDealsSection';
import TopMonthHotelsSection from '@/components/home/TopMonthHotelsSection';
import TravelDestinations from '@/components/home/TravelDestinations';
import RecentlyViewedHotels from '@/components/home/RecentlyViewedHotels';

import { homeApi } from '@/services/api/home.api';

interface HomeBannerItem {
  title?: string;
  subtitle?: string;
}

interface HomeApiData {
  banners?: HomeBannerItem[];
}

export default function HomePage() {
  const [data, setData] = useState<HomeApiData | null>(null);

  useEffect(() => {
    let active = true;
    homeApi
      .getHomeData()
      .then((result: HomeApiData) => {
        if (active) setData(result);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const bannerTitle = data?.banners?.[0]?.title;
  const bannerSubtitle = data?.banners?.[0]?.subtitle;

  return (
    <div className="luxury-site flex flex-col min-h-dvh bg-white">
      <Header />

      <main className="flex-1">
        {/* 1. Editorial Hero + Overlapping Search Console */}
        <div className="relative">
          <LuxuryHero bannerTitle={bannerTitle} bannerSubtitle={bannerSubtitle} />

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-16 sm:-mt-20 z-20">
            <LuxuryHotelSearch mode="hero" />
          </div>
        </div>

        {/* 2. Live Curated Hotels & Resorts (Immediate Actionable Inventory) */}
        <div className="bg-white pt-4">
          <HotelDealsSection />
        </div>

        {/* 3. Monthly Top-Ranked Properties (Distinct Horizontal Ranked Layout) */}
        <div className="border-t border-[#1E4752]/10 bg-[#1E4752]/[0.025]">
          <TopMonthHotelsSection />
        </div>

        {/* 4. Architectural Brand Narrative */}
        <div className="border-t border-[#1E4752]/10 bg-white">
          <LuxuryIntroSection />
        </div>

        {/* 5. Hotel Strengths & Live Room Craftsmanship */}
        <div className="border-t border-[#1E4752]/10 bg-white">
          <LuxuryTrustStrip />
        </div>

        {/* 6. Signature Hospitality Services Showcase */}
        <div className="border-t border-[#1E4752]/10 bg-white">
          <TravelDestinations />
        </div>

        {/* 7. Compact Recently Viewed Strip */}
        <div className="border-t border-[#1E4752]/10 bg-[#1E4752]/[0.02]">
          <RecentlyViewedHotels />
        </div>
      </main>

      <Footer />
    </div>
  );
}
