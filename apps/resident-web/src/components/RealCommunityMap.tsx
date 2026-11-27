import React, { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { useTheme } from '../context/ThemeContext';

interface ReportPin {
  id: string;
  title: string;
  description?: string;
  categoryName?: string;
  severity?: string;
  status: string;
  coverImage?: string;
  publicArea?: string;
  latitude?: number;
  longitude?: number;
}

interface RealCommunityMapProps {
  reports: ReportPin[];
  selectedReport: ReportPin | null;
  onSelectReport: (report: ReportPin) => void;
  getCategoryPhoto: (name?: string) => string;
}

export const RealCommunityMap: React.FC<RealCommunityMapProps> = ({
  reports,
  selectedReport,
  onSelectReport,
  getCategoryPhoto
}) => {
  const { isDark } = useTheme();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<{ [id: string]: any }>({});
  // Default to the latest high-resolution Satellite Hybrid view; "Clean Map" removed completely
  const [mapType, setMapType] = useState<'satellite' | 'streets'>('satellite');
  const [isLeafletReady, setIsLeafletReady] = useState(false);

  // Default coordinate cluster: Center of Nigeria (Abuja FCT)
  const defaultCenter = [9.0765, 7.3986];

  const getCoordinates = (rep: ReportPin, index: number): [number, number] => {
    if (rep.latitude && rep.longitude && !isNaN(rep.latitude) && !isNaN(rep.longitude)) {
      return [rep.latitude, rep.longitude];
    }
    const fallbackLocations: [number, number][] = [
      [9.0765, 7.4893], // Wuse 2, Abuja FCT
      [6.6018, 3.3515], // Ikeja, Lagos
      [4.8156, 7.0498], // Trans-Amadi, Port Harcourt, Rivers
      [12.0022, 8.5920], // Kano Municipal, Kano
      [7.4333, 3.9000], // Bodija, Ibadan, Oyo
      [6.4474, 7.5100], // Independence Layout, Enugu
      [6.3350, 5.6037], // Ring Road, Benin City, Edo
      [10.5105, 7.4165], // Kaduna Central, Kaduna
      [6.4531, 3.3958], // Marina, Lagos Island
      [9.0579, 7.4951]  // Garki, Abuja FCT
    ];
    return fallbackLocations[index % fallbackLocations.length];
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }

    if ((window as any).L) {
      setIsLeafletReady(true);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.async = true;
    script.onload = () => {
      setIsLeafletReady(true);
    };
    document.body.appendChild(script);

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isLeafletReady || !mapContainerRef.current || typeof window === 'undefined') return;
    const L = (window as any).L;
    if (!L) return;

    // Latest High-Resolution Google Satellite Hybrid (lyrs=y) & Google Streets (lyrs=m) up to Zoom 21
    const tileLayers: Record<'satellite' | 'streets', string> = {
      satellite: 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
      streets: 'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}'
    };

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: defaultCenter,
        zoom: 14,
        maxZoom: 21,
        zoomControl: false
      });

      const tileLayer = L.tileLayer(tileLayers[mapType], {
        attribution: '&copy; Google Satellite &amp; Fix9ja GIS',
        maxZoom: 21
      }).addTo(map);

      mapInstanceRef.current = map;
      (map as any)._tileLayer = tileLayer;

      L.control.zoom({ position: 'topright' }).addTo(map);
    } else {
      const map = mapInstanceRef.current;
      if ((map as any)._tileLayer) {
        map.removeLayer((map as any)._tileLayer);
      }
      const newLayer = L.tileLayer(tileLayers[mapType], {
        attribution: '&copy; Google Satellite &amp; Fix9ja GIS',
        maxZoom: 21
      }).addTo(map);
      (map as any)._tileLayer = newLayer;
    }

    const map = mapInstanceRef.current;

    Object.values(markersRef.current).forEach((m) => map.removeLayer(m));
    markersRef.current = {};

    const bounds = L.latLngBounds([]);

    reports.forEach((rep, idx) => {
      const coords = getCoordinates(rep, idx);
      bounds.extend(coords);

      const isSelected = selectedReport?.id === rep.id;
      const isResolved = rep.status === 'RESOLVED' || rep.status === 'CLOSED';
      const isCritical = rep.severity === 'CRITICAL' || rep.severity === 'HIGH';

      const color = isResolved ? '#008751' : isCritical ? '#DC2626' : '#D97706';

      const customIcon = L.divIcon({
        className: 'custom-community-pin',
        html: `
          <div style="position: relative; width: 38px; height: 38px; cursor: pointer;">
            <div style="
              position: absolute;
              inset: 0;
              border-radius: 9999px;
              background-color: ${color};
              opacity: ${isSelected ? '0.8' : '0.4'};
              animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;
            "></div>
            <div style="
              position: relative;
              width: 38px;
              height: 38px;
              border-radius: 9999px;
              background-color: ${color};
              border: 3px solid #ffffff;
              box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.45);
              display: flex;
              align-items: center;
              justify-content: center;
              color: #ffffff;
              font-weight: 900;
              font-size: 13px;
              transform: ${isSelected ? 'scale(1.22)' : 'scale(1)'};
              transition: transform 0.2s ease;
            ">
              ${idx + 1}
            </div>
          </div>
        `,
        iconSize: [38, 38],
        iconAnchor: [19, 19],
        popupAnchor: [0, -20]
      });

      const marker = L.marker(coords, { icon: customIcon }).addTo(map);

      const photoUrl = rep.coverImage || getCategoryPhoto(rep.categoryName);
      const titleColor = isDark ? '#F8FAFC' : '#0F172A';
      const areaColor = isDark ? '#CBD5E1' : '#64748B';
      const catColor = isDark ? '#34D399' : '#008751';
      const borderColor = isDark ? '#21382E' : '#E2E8F0';
      const statusTextColor = isResolved
        ? (isDark ? '#34D399' : '#008751')
        : isCritical
        ? (isDark ? '#F87171' : '#DC2626')
        : (isDark ? '#FBBF24' : '#D97706');

      const popupHtml = `
        <div class="leaflet-custom-popup-card" style="font-family: sans-serif; padding: 2px; width: 225px;">
          <div style="border-radius: 10px; overflow: hidden; height: 110px; margin-bottom: 8px; background: #0F172A;">
            <img src="${photoUrl}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.src='/images/fixed-road.jpg'" />
          </div>
          <div class="leaflet-popup-category" style="font-size: 10px; font-weight: 800; color: ${catColor}; text-transform: uppercase; margin-bottom: 2px;">
            ${rep.categoryName || 'Community Defect'}
          </div>
          <div class="leaflet-popup-title" style="font-size: 12px; font-weight: 800; color: ${titleColor}; margin-bottom: 4px; line-height: 1.25;">
            ${rep.title}
          </div>
          <div class="leaflet-popup-area" style="font-size: 10px; color: ${areaColor}; margin-bottom: 8px; font-weight: 600;">
            ${rep.publicArea || 'Lagos Community'}
          </div>
          <div class="leaflet-popup-footer" style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid ${borderColor}; padding-top: 6px;">
            <span style="font-size: 10px; font-weight: 800; color: ${statusTextColor};">${rep.status}</span>
            <span class="leaflet-popup-link" style="font-size: 10px; font-weight: 700; color: ${catColor}; text-decoration: underline;">Inspect Pin →</span>
          </div>
        </div>
      `;

      marker.bindPopup(popupHtml);

      marker.on('click', () => {
        onSelectReport(rep);
      });

      markersRef.current[rep.id] = marker;
    });

    if (selectedReport) {
      const idx = reports.findIndex((r) => r.id === selectedReport.id);
      if (idx !== -1) {
        const coords = getCoordinates(selectedReport, idx);
        map.flyTo(coords, 17, { duration: 1.2 });
        const m = markersRef.current[selectedReport.id];
        if (m) {
          m.openPopup();
        }
      }
    } else if (reports.length > 0 && bounds.isValid()) {
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });
    }
  }, [isLeafletReady, reports, selectedReport, mapType, isDark]);

  const handleResetView = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo(defaultCenter, 14, { duration: 1.0 });
    }
  };

  return (
    <div className="relative rounded-3xl overflow-hidden shadow-2xl border border-slate-200 bg-slate-900 min-h-[540px] flex flex-col">
      {/* Top Map Control Bar */}
      <div className="absolute top-4 left-4 right-4 z-[400] flex flex-wrap items-center justify-between gap-3 pointer-events-none">
        <div className="pointer-events-auto bg-slate-900/90 backdrop-blur-md px-4 py-2.5 rounded-2xl border border-slate-700/80 shadow-lg flex items-center space-x-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#10B981] animate-ping"></span>
          <span className="text-xs font-black text-white tracking-wide">
            Live Satellite Community Map
          </span>
          <span className="text-[11px] font-mono text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-800">
            {reports.length} Verified Incidents
          </span>
        </div>

        {/* Map Style Controls (Satellite HD & Street View only — Clean Map removed) */}
        <div className="pointer-events-auto flex items-center bg-white/95 backdrop-blur-md p-1 rounded-2xl shadow-lg border border-slate-200">
          <button
            type="button"
            onClick={() => setMapType('satellite')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 ${
              mapType === 'satellite'
                ? 'bg-[#008751] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Icon name="globe" className="w-3.5 h-3.5" />
            <span>Latest Satellite HD</span>
          </button>
          <button
            type="button"
            onClick={() => setMapType('streets')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 ${
              mapType === 'streets'
                ? 'bg-[#008751] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Icon name="map" className="w-3.5 h-3.5" />
            <span>Street View</span>
          </button>
        </div>
      </div>

      {/* Leaflet Real Map Container */}
      <div
        ref={mapContainerRef}
        className="w-full flex-1 min-h-[480px] bg-[#0E1E14] z-10"
      >
        {!isLeafletReady && (
          <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-white space-y-3">
            <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-sm font-bold text-slate-200">
              Loading High-Resolution Satellite Map...
            </p>
          </div>
        )}
      </div>

      {/* Bottom Map Legend and Controls */}
      <div className="bg-slate-900/95 backdrop-blur-md border-t border-slate-800 px-6 py-3.5 z-[400] flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center space-x-4 text-slate-300">
          <div className="flex items-center space-x-1.5">
            <span className="w-3 h-3 rounded-full bg-red-600 border border-white"></span>
            <span className="text-[11px] font-semibold">Critical Hazard / Urgent</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-3 h-3 rounded-full bg-amber-500 border border-white"></span>
            <span className="text-[11px] font-semibold">Being Checked by Staff</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-3 h-3 rounded-full bg-[#008751] border border-white"></span>
            <span className="text-[11px] font-semibold">Physically Resolved</span>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={handleResetView}
            className="text-[11px] font-bold text-slate-300 hover:text-white px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors flex items-center space-x-1.5"
          >
            <Icon name="pin" className="w-3.5 h-3.5 text-emerald-400" />
            <span>Reset to Nigeria View</span>
          </button>
        </div>
      </div>
    </div>
  );
};
