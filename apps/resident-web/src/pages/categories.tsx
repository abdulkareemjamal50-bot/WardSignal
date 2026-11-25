import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Layout } from '../components/Layout';
import { Button, Card, Badge } from '@design-system/react';
import { api } from '../api/client';
import { Icon, IconName } from '../components/Icon';

export default function CategoriesPage() {
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.meta.getCategories()
      .then((data) => setCategories(data.categories || []))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const categoryMetadata: Record<string, { image: string; icon: IconName; dept: string }> = {
    'Potholes & Road Damage': {
      image: '/images/awolowo-crater.jpg',
      icon: 'road',
      dept: 'Public Works & Roads'
    },
    'Flooding & Drainage': {
      image: '/images/drainage.jpg',
      icon: 'droplets',
      dept: 'Drainage & Water Management'
    },
    'Streetlights & Signals': {
      image: '/images/streetlight.jpg',
      icon: 'bulb',
      dept: 'Electrical & Lighting'
    },
    'Water & Pipeline Leaks': {
      image: '/images/drainage.jpg',
      icon: 'water',
      dept: 'Public Water Supply'
    },
    'Waste & Sanitation': {
      image: '/images/waste-sanitation.jpg',
      icon: 'trash',
      dept: 'Environmental Sanitation'
    },
    'Public Facilities & Parks': {
      image: '/images/fixed-road.jpg',
      icon: 'landmark',
      dept: 'Local Works & Facilities Team'
    }
  };

  return (
    <Layout title="Civic Infrastructure Categories — Fix9ja">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="max-w-3xl mb-12">
          <div className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-[#008751]/10 text-[#008751] mb-3 border border-[#008751]/20">
            Official Community Taxonomy
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-[#0F172A] tracking-tight">
            Civic Infrastructure Taxonomies
          </h1>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Fix9ja automatically classifies defect evidence and notifies the specialized municipal agency responsible for your local community. Select a category below to report or monitor.
          </p>
        </div>

        {loading ? (
          <div className="py-20 text-center text-sm text-slate-400">Loading civic categories...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {categories.map((c) => {
              const meta = categoryMetadata[c.name] || {
                image: '/images/fixed-road.jpg',
                icon: 'landmark' as IconName,
                dept: 'Public Works Department'
              };

              return (
                <Card key={c.id} className="flex flex-col justify-between overflow-hidden border border-slate-200 shadow-sm hover:shadow-lg transition-all duration-200 group">
                  <div>
                    {/* Category Photo Header */}
                    <div className="relative aspect-video w-full overflow-hidden bg-slate-100">
                      <img
                        src={meta.image}
                        alt={c.name}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent"></div>
                      <div className="absolute top-3 left-3 bg-white/95 backdrop-blur-sm px-2.5 py-1 rounded-md text-xs font-bold text-slate-900 shadow-sm flex items-center space-x-1.5">
                        <Icon name={meta.icon} className="w-3.5 h-3.5 text-[#008751]" />
                        <span>{c.name}</span>
                      </div>
                      <div className="absolute bottom-3 left-3 text-[11px] text-emerald-300 font-semibold">
                        Assigned to: {meta.dept}
                      </div>
                    </div>

                    <div className="p-6">
                      <h3 className="text-base font-bold text-slate-900 mb-2 group-hover:text-[#008751] transition-colors">
                        {c.name}
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed mb-4">
                        {c.description}
                      </p>
                    </div>
                  </div>

                  <div className="p-6 pt-0">
                    <div className="flex gap-2 pt-4 border-t border-slate-100">
                      <Link href={`/report/new?category=${encodeURIComponent(c.id)}`} className="flex-1">
                        <Button size="sm" className="w-full">
                          Report Issue
                        </Button>
                      </Link>
                      <Link href={`/explore?category=${encodeURIComponent(c.id)}`}>
                        <Button variant="outline" size="sm">
                          Browse ({meta.icon})
                        </Button>
                      </Link>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </Layout>
  );
}
