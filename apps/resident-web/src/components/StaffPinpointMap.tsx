import React, { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { useTheme } from '../context/ThemeContext';

export interface StaffReportPin {
  id: string;
  title: string;
  description?: string;
  categoryName?: string;
  departmentName?: string;
  assignedStaffName?: string;
  assignedStaffUserId?: string;
  severity?: string;
  status: string;
  coverImage?: string;
  publicArea?: string;
  latitude?: number;
  longitude?: number;
  createdAt?: string;
}

interface StaffPinpointMapProps {
  reports: StaffReportPin[];
  selectedReport: StaffReportPin | null;
  onSelectReport: (report: StaffReportPin) => void;
  getCategoryPhoto: (name?: string) => string;
}

export const StaffPinpointMap: React.FC<StaffPinpointMapProps> = ({
  reports,
  selectedReport,
  onSelectReport,
  getCategoryPhoto
}) => {
  const { isDark } = useTheme();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<{ [id: string]: any }>({});
  // Default to the latest high-resolution Satellite Hybrid view; "Clean GIS" removed completely
  const [mapType, setMapType] = useState<'satellite' | 'streets'>('satellite');
  const [isLeafletReady, setIsLeafletReady] = useState(false);

  const defaultCenter = [9.0765, 7.3986];

  const getCoordinates = (rep: StaffReportPin, index: number): [number, number] => {
    if (rep.latitude && rep.longitude && !isNaN(rep.latitude) && !isNaN(rep.longitude)) {
      return [rep.latitude, rep.longitude];
    }
    const fallbackLocations: [number, number][] = [
      [9.0765, 7.4893], // Wuse 2, Abuja FCT
      [6.6018, 3.3515], // Ikeja, Lagos
      [4.8156, 7.0498], // Port Harcourt, Rivers
      [12.0022, 8.5920], // Kano Municipal, Kano
      [7.4333, 3.9000], // Bodija, Ibadan, Oyo
      [6.4474, 7.5100], // Independence Layout, Enugu
      [6.3350, 5.6037], // Ring Road, Benin City, Edo
      [10.5105, 7.4165]  // Kaduna Central, Kaduna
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
      const isWorkStarted = rep.status === 'IN_PROGRESS' || rep.status === 'ASSIGNED';
      const isCritical = rep.severity === 'CRITICAL' || rep.severity === 'HIGH';

      const color = isResolved
        ? '#008751'
        : isWorkStarted
        ? '#2563EB'
        : isCritical
        ? '#DC2626'
        : '#D97706';

      const customIcon = L.divIcon({
        className: 'custom-staff-pin',
        html: `
          <div style="position: relative; width: 40px; height: 40px; cursor: pointer;">
            <div style="
              position: absolute;
              inset: 0;
              border-radius: 9999px;
              background-color: ${color};
              opacity: ${isSelected ? '0.8' : '0.4'};
              animation: ping 1.6s cubic-bezier(0, 0, 0.2, 1) infinite;
            "></div>
            <div style="
              position: relative;
              width: 40px;
              height: 40px;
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
        iconSize: [40, 40],
        iconAnchor: [20, 20],
        popupAnchor: [0, -20]
      });

      const marker = L.marker(coords, { icon: customIcon }).addTo(map);
      const photoUrl = rep.coverImage || getCategoryPhoto(rep.categoryName);
      const workBadge = isResolved
        ? 'WORK RESOLVED'
        : isWorkStarted
        ? 'WORK IN PROGRESS'
        : 'AWAITING DISPATCH';

      const titleColor = isDark ? '#F8FAFC' : '#0F172A';
      const areaColor = isDark ? '#CBD5E1' : '#475569';
      const gpsColor = isDark ? '#94A3B8' : '#64748B';
      const catColor = isDark ? '#34D399' : '#008751';
      const borderColor = isDark ? '#21382E' : '#E2E8F0';
      const badgeColor = isResolved
        ? (isDark ? '#34D399' : '#008751')
        : isWorkStarted
        ? (isDark ? '#60A5FA' : '#2563EB')
        : isCritical
        ? (isDark ? '#F87171' : '#DC2626')
        : (isDark ? '#FBBF24' : '#D97706');

      const popupHtml = `
        <div class="leaflet-custom-popup-card" style="font-family: sans-serif; padding: 2px; width: 235px;">
          <div style="border-radius: 10px; overflow: hidden; height: 105px; margin-bottom: 8px; background: #0F172A; position: relative;">
            <img src="${photoUrl}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.src='/images/fixed-road.jpg'" />
            <div style="position: absolute; top: 6px; left: 6px; background: rgba(15,23,42,0.85); color: #fff; font-size: 9px; font-weight: 800; padding: 2px 6px; border-radius: 6px;">
              PIN #${idx + 1} &bull; ${rep.severity || 'MEDIUM'}
            </div>
          </div>
          <div class="leaflet-popup-category" style="font-size: 10px; font-weight: 800; color: ${catColor}; text-transform: uppercase; margin-bottom: 2px;">
            ${rep.categoryName || 'Infrastructure Defect'}
          </div>
          <div class="leaflet-popup-title" style="font-size: 12px; font-weight: 800; color: ${titleColor}; margin-bottom: 4px; line-height: 1.25;">
            ${rep.title}
          </div>
          <div class="leaflet-popup-area" style="font-size: 10px; color: ${areaColor}; margin-bottom: 4px; font-weight: 600;">
            ${rep.publicArea || 'Nigerian Community Area'}
          </div>
          <div class="leaflet-popup-gps" style="font-size: 9px; color: ${gpsColor}; font-family: monospace; margin-bottom: 6px;">
            GPS: ${coords[0].toFixed(4)}, ${coords[1].toFixed(4)}
          </div>
          <div class="leaflet-popup-footer" style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid ${borderColor}; padding-top: 6px;">
            <span style="font-size: 9px; font-weight: 800; color: ${badgeColor};">${workBadge}</span>
            <span class="leaflet-popup-link" style="font-size: 10px; font-weight: 700; color: ${catColor};">Inspect Pin →</span>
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
        map.flyTo(coords, 17, { duration: 1.1 });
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
    <div className="relative rounded-2xl overflow-hidden shadow-xl border border-emerald-200/80 bg-slate-900 min-h-[500px] flex flex-col">
      {/* Top Map Control Bar */}
      <div className="absolute top-3.5 left-3.5 right-3.5 z-[400] flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto bg-slate-900/90 backdrop-blur-md px-3.5 py-2 rounded-xl border border-slate-700/80 shadow-lg flex items-center space-x-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#10B981] animate-ping"></span>
          <span className="text-xs font-black text-white tracking-wide">
            Pinpoint Satellite Field GIS Map
          </span>
          <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/70 px-2 py-0.5 rounded-full border border-emerald-800">
            {reports.length} Active Pins
          </span>
        </div>

        {/* Map Layer Switcher (Latest Satellite HD & Street Map only — Clean GIS removed) */}
        <div className="pointer-events-auto flex items-center bg-white/95 backdrop-blur-md p-1 rounded-xl shadow-lg border border-slate-200">
          <button
            type="button"
            onClick={() => setMapType('satellite')}
            className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center space-x-1.5 ${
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
            className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center space-x-1.5 ${
              mapType === 'streets'
                ? 'bg-[#008751] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Icon name="map" className="w-3.5 h-3.5" />
            <span>Street Map</span>
          </button>
        </div>
      </div>

      {/* Leaflet Container */}
      <div
        ref={mapContainerRef}
        className="w-full flex-1 min-h-[440px] bg-[#0E1E14] z-10"
      >
        {!isLeafletReady && (
          <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-white space-y-3">
            <div className="w-9 h-9 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-xs font-bold text-slate-200">
              Loading High-Resolution Satellite Field Map...
            </p>
          </div>
        )}
      </div>

      {/* Bottom Legend */}
      <div className="bg-slate-900/95 backdrop-blur-md border-t border-slate-800 px-4 py-2.5 z-[400] flex flex-wrap items-center justify-between gap-3 text-[11px]">
        <div className="flex flex-wrap items-center gap-3 text-slate-300">
          <div className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 border border-white"></span>
            <span>Critical / Urgent</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 border border-white"></span>
            <span>Awaiting Dispatch</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600 border border-white"></span>
            <span>Work In Progress</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#008751] border border-white"></span>
            <span>Resolved</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleResetView}
          className="text-[11px] font-bold text-slate-300 hover:text-white px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors"
        >
          Recenter Pinpoints
        </button>
      </div>
    </div>
  );
};
