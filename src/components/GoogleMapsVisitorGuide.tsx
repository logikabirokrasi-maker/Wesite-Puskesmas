import React, { useState } from 'react';
import {
  Car,
  Check,
  Copy,
  ExternalLink,
  Footprints,
  LocateFixed,
  MapPin,
  Navigation,
  Smartphone,
  X,
} from 'lucide-react';
import type { FacilityLocation } from '../types/puskesmas';
import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsPlaceUrl,
  formatCoordinates,
  isValidLatLng,
} from '../utils/coordinates';
import { GoogleMapsPinLogo } from './GoogleMapsPinLogo';

interface GoogleMapsVisitorGuideProps {
  facilityName: string;
  address: string;
  emergencyPhone: string;
  location?: FacilityLocation;
  primaryColor: string;
  accentColor: string;
  cardBg: string;
}

interface LatLngCoords {
  lat: number;
  lng: number;
}

export const GoogleMapsVisitorGuide: React.FC<GoogleMapsVisitorGuideProps> = ({
  facilityName,
  address,
  emergencyPhone,
  location,
  primaryColor,
  accentColor,
  cardBg,
}) => {
  const [copiedCoords, setCopiedCoords] = useState(false);
  const [travelMode, setTravelMode] = useState<'DRIVING' | 'WALKING'>('DRIVING');
  const [originText, setOriginText] = useState('');
  const [originCoords, setOriginCoords] = useState<LatLngCoords | null>(null);
  const [originLabel, setOriginLabel] = useState('');
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const hasCoords = isValidLatLng(location?.latitude, location?.longitude);
  const lat = location?.latitude ?? null;
  const lng = location?.longitude ?? null;
  const landmarkNote = location?.landmarkNote || '';

  function handleCopyCoords() {
    if (lat === null || lng === null) return;
    const text = formatCoordinates(lat, lng);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => undefined);
    }
    setCopiedCoords(true);
    window.setTimeout(() => setCopiedCoords(false), 2000);
  }

  function handleUseMyLocation() {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError('Peramban Anda tidak mendukung fitur lokasi GPS. Anda tetap bisa langsung membuka Google Maps.');
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: LatLngCoords = {
          lat: Math.round(pos.coords.latitude * 1_000_000) / 1_000_000,
          lng: Math.round(pos.coords.longitude * 1_000_000) / 1_000_000,
        };
        setOriginCoords(coords);
        setOriginLabel('Lokasi GPS perangkat Anda saat ini');
        setOriginText('');
        setGeoLoading(false);
      },
      (err) => {
        setGeoLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError('Izin GPS ditolak. Tidak masalah — langsung tekan tombol Buka Google Maps agar aplikasi Google Maps di HP mendeteksi lokasi Anda otomatis.');
        } else {
          setGeoError('Gagal mendeteksi GPS di browser. Tekan langsung tombol Buka Google Maps di bawah.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  function handleClearOrigin() {
    setGeoError(null);
    setOriginCoords(null);
    setOriginLabel('');
    setOriginText('');
  }

  if (!hasCoords || lat === null || lng === null) {
    return (
      <div
        id="lokasi-puskesmas"
        className="rounded-xl border border-slate-200 p-6 sm:p-7 mb-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5"
        style={{ backgroundColor: cardBg }}
      >
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-bold" style={{ color: primaryColor }}>
            <GoogleMapsPinLogo className="w-5 h-5 shrink-0" />
            <span>Panduan Arah Langsung Google Maps</span>
          </div>
          <h3 className="text-lg font-display font-bold text-slate-900">
            Koordinat Tujuan Belum Diatur Admin
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Petugas Admin Puskesmas belum memasukkan titik koordinat GPS untuk {facilityName}. Setelah
            koordinat dimasukkan melalui Menu Admin → Lokasi &amp; Google Maps, pengunjung di HP maupun
            komputer akan langsung diarahkan ke aplikasi Google Maps.
          </p>
          <p className="text-xs text-slate-500 pt-1">Alamat terdaftar: {address}</p>
        </div>
      </div>
    );
  }

  const effectiveOrigin: LatLngCoords | string | null =
    originCoords || (originText.trim() ? originText.trim() : null);

  const directionsUrl = buildGoogleMapsDirectionsUrl({
    destLat: lat,
    destLng: lng,
    origin: effectiveOrigin,
    travelMode,
  });
  const placeUrl = buildGoogleMapsPlaceUrl(lat, lng);

  return (
    <div
      id="lokasi-puskesmas"
      className="rounded-xl border border-slate-200 p-5 sm:p-7 mb-10 space-y-5"
      style={{ backgroundColor: cardBg }}
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-bold" style={{ color: primaryColor }}>
            <GoogleMapsPinLogo className="w-5 h-5 shrink-0" />
            <span>Arah Langsung ke Google Maps</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-display font-extrabold text-slate-950">
            Lokasi &amp; Penunjuk Arah ke {facilityName}
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">{address}</p>
          {landmarkNote && (
            <p className="text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200/80 px-3 py-1.5 rounded-lg w-fit">
              Patokan lokasi: {landmarkNote}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyCoords}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-mono-tabular font-semibold rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 min-h-[44px]"
            title="Salin koordinat latitude, longitude"
          >
            {copiedCoords ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                <span>Koordinat Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-slate-500" aria-hidden="true" />
                <span>{formatCoordinates(lat, lng)}</span>
              </>
            )}
          </button>

          <a
            href={placeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 min-h-[44px] whitespace-nowrap"
          >
            <MapPin className="w-4 h-4 text-slate-600" aria-hidden="true" />
            <span>Lihat Pin</span>
            <ExternalLink className="w-3 h-3 text-slate-400" aria-hidden="true" />
          </a>

          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-xs sm:text-sm font-bold text-white rounded-xl min-h-[44px] whitespace-nowrap shadow-xs transition-opacity hover:opacity-95"
            style={{ backgroundColor: primaryColor }}
          >
            <GoogleMapsPinLogo className="w-5 h-5 shrink-0 bg-white rounded-full p-0.5" />
            <span>Buka Google Maps</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-90" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Direct Mobile & Desktop Redirect Card */}
      <div className="rounded-xl border border-sky-200/90 bg-sky-50/70 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 shadow-xs flex items-center justify-center shrink-0">
            <GoogleMapsPinLogo className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-display font-bold text-slate-900 flex items-center gap-2">
              <span>Langsung Terhubung ke Aplikasi Google Maps di Handphone</span>
            </p>
            <p className="text-xs text-slate-600 leading-relaxed">
              Portal ini tidak memuat peta berat di halaman web. Saat Anda mengetuk tombol{' '}
              <strong>Buka Google Maps</strong>, perangkat langsung mengarahkan ke aplikasi Google Maps
              menuju koordinat{' '}
              <span className="font-mono-tabular font-semibold text-slate-900">
                {formatCoordinates(lat, lng)}
              </span>
              {emergencyPhone ? ` · UGD 24 Jam: ${emergencyPhone}` : ''}.
            </p>
          </div>
        </div>

        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2.5 px-5 py-3 text-xs sm:text-sm font-bold text-slate-950 bg-white border-2 border-sky-400 hover:border-sky-600 hover:bg-white rounded-xl min-h-[46px] whitespace-nowrap shrink-0 shadow-xs transition-all"
        >
          <Navigation className="w-4 h-4 text-sky-700 shrink-0" aria-hidden="true" />
          <span>Arahkan ke Google Maps</span>
          <ExternalLink className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
        </a>
      </div>

      {/* Optional Route Preferences Before Redirecting */}
      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/90 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Smartphone className="w-4 h-4" style={{ color: primaryColor }} aria-hidden="true" />
              <span>Atur Moda &amp; Titik Berangkat (Opsional)</span>
            </p>
            <p className="text-[11px] text-slate-600">
              Kosongkan titik asal jika ingin Google Maps di HP otomatis memakai posisi Anda saat ini.
            </p>
          </div>

          <div
            className="inline-flex items-center gap-1 p-1 rounded-lg border border-slate-200 bg-white"
            role="group"
            aria-label="Moda perjalanan"
          >
            <button
              type="button"
              onClick={() => setTravelMode('DRIVING')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors min-h-[34px] ${
                travelMode === 'DRIVING' ? 'text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
              style={travelMode === 'DRIVING' ? { backgroundColor: primaryColor } : undefined}
            >
              <Car className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Kendaraan</span>
            </button>
            <button
              type="button"
              onClick={() => setTravelMode('WALKING')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors min-h-[34px] ${
                travelMode === 'WALKING' ? 'text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
              style={travelMode === 'WALKING' ? { backgroundColor: primaryColor } : undefined}
            >
              <Footprints className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Jalan Kaki</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row gap-2.5 items-stretch md:items-center">
          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={geoLoading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-lg text-white min-h-[42px] whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 disabled:opacity-60"
            style={{ backgroundColor: accentColor }}
          >
            <LocateFixed className="w-4 h-4" aria-hidden="true" />
            <span>{geoLoading ? 'Mendeteksi GPS...' : 'Pakai GPS Perangkat'}</span>
          </button>

          <div className="relative flex-1 min-w-0">
            <input
              type="text"
              value={originCoords ? originLabel : originText}
              onChange={(e) => {
                if (originCoords) {
                  setOriginCoords(null);
                  setOriginLabel('');
                }
                setOriginText(e.target.value);
              }}
              placeholder="Atau ketik nama desa/alamat awal (opsional)..."
              aria-label="Titik berangkat opsional"
              className="w-full pl-3.5 pr-9 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 min-h-[42px]"
            />
            {(originCoords || originText) && (
              <button
                type="button"
                onClick={handleClearOrigin}
                aria-label="Hapus titik awal"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold rounded-lg text-white min-h-[42px] whitespace-nowrap shrink-0 transition-opacity hover:opacity-95"
            style={{ backgroundColor: primaryColor }}
          >
            <GoogleMapsPinLogo className="w-4 h-4 shrink-0 bg-white rounded-full p-0.5" />
            <span>Mulai Navigasi</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-90" aria-hidden="true" />
          </a>
        </div>

        {geoError && (
          <div role="alert" className="p-2.5 rounded-lg border border-amber-200 bg-amber-50 text-xs text-amber-900">
            {geoError}
          </div>
        )}

        <p className="text-[11px] text-slate-500">
          Privasi lokasi: Koordinat GPS perangkat hanya dipakai di tautan Google Maps pada perangkat Anda dan tidak pernah disimpan di server Puskesmas.
        </p>
      </div>
    </div>
  );
};
