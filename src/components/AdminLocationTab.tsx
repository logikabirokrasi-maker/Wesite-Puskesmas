import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Compass,
  Copy,
  ExternalLink,
  LocateFixed,
  MapPin,
  Navigation,
  Save,
  Smartphone,
  Trash2,
} from 'lucide-react';
import type { SiteConfig } from '../types/puskesmas';
import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsPlaceUrl,
  formatCoordinates,
  isValidLatLng,
  parseCoordinateInput,
} from '../utils/coordinates';
import { GoogleMapsPinLogo } from './GoogleMapsPinLogo';

interface AdminLocationTabProps {
  config: SiteConfig;
  token: string;
  onConfigSaved: (updated: SiteConfig) => void;
}

interface LatLngCoords {
  lat: number;
  lng: number;
}

function roundCoord(val: number): number {
  return Math.round(val * 1_000_000) / 1_000_000;
}

function formatTimestampShort(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(d);
}

export const AdminLocationTab: React.FC<AdminLocationTabProps> = ({
  config,
  token,
  onConfigSaved,
}) => {
  const savedLoc = config.facilityLocation;
  const hasSavedCoords = isValidLatLng(savedLoc?.latitude, savedLoc?.longitude);

  const [latInput, setLatInput] = useState<string>(
    hasSavedCoords && savedLoc?.latitude !== null && savedLoc?.latitude !== undefined
      ? String(savedLoc.latitude)
      : ''
  );
  const [lngInput, setLngInput] = useState<string>(
    hasSavedCoords && savedLoc?.longitude !== null && savedLoc?.longitude !== undefined
      ? String(savedLoc.longitude)
      : ''
  );
  const [zoom, setZoom] = useState<number>(savedLoc?.zoom ?? 16);
  const [landmarkNote, setLandmarkNote] = useState<string>(savedLoc?.landmarkNote ?? '');
  const [address, setAddress] = useState<string>(config.address ?? '');
  const [pasteInput, setPasteInput] = useState<string>('');

  const [geoLoading, setGeoLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    const loc = config.facilityLocation;
    const valid = isValidLatLng(loc?.latitude, loc?.longitude);
    setLatInput(valid && loc?.latitude !== null && loc?.latitude !== undefined ? String(loc.latitude) : '');
    setLngInput(valid && loc?.longitude !== null && loc?.longitude !== undefined ? String(loc.longitude) : '');
    setZoom(loc?.zoom ?? 16);
    setLandmarkNote(loc?.landmarkNote ?? '');
    setAddress(config.address ?? '');
  }, [config]);

  const draftCoords = useMemo<LatLngCoords | null>(() => {
    if (!latInput.trim() || !lngInput.trim()) return null;
    const lat = Number(latInput);
    const lng = Number(lngInput);
    return isValidLatLng(lat, lng) ? { lat: roundCoord(lat), lng: roundCoord(lng) } : null;
  }, [latInput, lngInput]);

  function handleApplyPaste() {
    setFeedback(null);
    const parsed = parseCoordinateInput(pasteInput);
    if (!parsed) {
      setFeedback({
        type: 'error',
        text: 'Format tidak dikenali. Tempel koordinat seperti "-2.987654, 119.765432" atau salinan URL lengkap Google Maps.',
      });
      return;
    }
    const lat = roundCoord(parsed.lat);
    const lng = roundCoord(parsed.lng);
    setLatInput(String(lat));
    setLngInput(String(lng));
    setFeedback({
      type: 'success',
      text: `Koordinat (${formatCoordinates(lat, lng)}) berhasil diterapkan. Klik Simpan untuk mempublikasikan ke tombol arah Google Maps.`,
    });
  }

  function handleUseCurrentGps() {
    setFeedback(null);
    if (!navigator.geolocation) {
      setFeedback({ type: 'error', text: 'Peramban Anda tidak mendukung deteksi lokasi GPS.' });
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = roundCoord(pos.coords.latitude);
        const lng = roundCoord(pos.coords.longitude);
        setLatInput(String(lat));
        setLngInput(String(lng));
        setGeoLoading(false);
        setFeedback({
          type: 'success',
          text: `Koordinat GPS perangkat (${formatCoordinates(lat, lng)}) terdeteksi. Periksa angka lalu klik Simpan.`,
        });
      },
      (err) => {
        setGeoLoading(false);
        setFeedback({
          type: 'error',
          text:
            err.code === err.PERMISSION_DENIED
              ? 'Izin lokasi ditolak oleh browser. Anda tetap bisa menempel link Google Maps atau mengetik koordinat manual.'
              : 'Gagal mengambil lokasi GPS perangkat.',
        });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  async function handleSaveLocation(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (!draftCoords) {
      setFeedback({
        type: 'error',
        text: 'Koordinat Latitude (-90 s.d. 90) dan Longitude (-180 s.d. 180) wajib diisi dengan angka yang valid.',
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/admin/location', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          latitude: draftCoords.lat,
          longitude: draftCoords.lng,
          zoom,
          landmarkNote: landmarkNote.trim(),
          address: address.trim(),
        }),
      });
      const json = (await res.json()) as { config?: SiteConfig; error?: string };
      if (!res.ok || !json.config) {
        throw new Error(json.error || 'Gagal menyimpan titik koordinat lokasi.');
      }
      onConfigSaved(json.config);
      setConfirmClearOpen(false);
      setFeedback({
        type: 'success',
        text: `Titik tujuan (${formatCoordinates(draftCoords.lat, draftCoords.lng)}) berhasil disimpan dan langsung aktif mengarahkan pengunjung ke Google Maps.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan lokasi.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleClearLocation() {
    setFeedback(null);
    setSaving(true);
    try {
      const res = await fetch('/api/admin/location', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          clear: true,
          zoom,
          landmarkNote: landmarkNote.trim(),
          address: address.trim(),
        }),
      });
      const json = (await res.json()) as { config?: SiteConfig; error?: string };
      if (!res.ok || !json.config) {
        throw new Error(json.error || 'Gagal menghapus titik koordinat.');
      }
      onConfigSaved(json.config);
      setLatInput('');
      setLngInput('');
      setConfirmClearOpen(false);
      setFeedback({
        type: 'success',
        text: 'Titik koordinat lokasi telah dihapus/dinonaktifkan sementara dari situs publik.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menghapus koordinat.',
      });
    } finally {
      setSaving(false);
    }
  }

  const testDirectionsUrl = draftCoords
    ? buildGoogleMapsDirectionsUrl({ destLat: draftCoords.lat, destLng: draftCoords.lng })
    : null;
  const testPlaceUrl = draftCoords
    ? buildGoogleMapsPlaceUrl(draftCoords.lat, draftCoords.lng)
    : null;

  function handleCopyDirectionsLink() {
    if (!testDirectionsUrl) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(testDirectionsUrl).catch(() => undefined);
    }
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  }

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      <div
        className={`rounded-xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          hasSavedCoords
            ? 'border-emerald-200 bg-emerald-50/70'
            : 'border-amber-200 bg-amber-50/80'
        }`}
      >
        <div className="flex items-start gap-3">
          {hasSavedCoords ? (
            <GoogleMapsPinLogo className="w-6 h-6 shrink-0 mt-0.5" />
          ) : (
            <Compass className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <div className="space-y-1">
            <h2 className="text-sm sm:text-base font-display font-bold text-slate-900">
              {hasSavedCoords
                ? `Arah Langsung Google Maps Aktif untuk ${config.name}`
                : `Koordinat Tujuan Google Maps Belum Ditetapkan`}
            </h2>
            {hasSavedCoords && savedLoc?.latitude != null && savedLoc?.longitude != null ? (
              <p className="text-xs text-slate-700">
                Koordinat terpublikasi:{' '}
                <span className="font-mono-tabular font-bold text-slate-900">
                  {formatCoordinates(savedLoc.latitude, savedLoc.longitude)}
                </span>
                {savedLoc.updatedAt && ` · Diperbarui ${formatTimestampShort(savedLoc.updatedAt)}`}
                {' · Tidak memuat peta API; pengunjung di HP langsung diarahkan ke aplikasi Google Maps.'}
              </p>
            ) : (
              <p className="text-xs text-amber-900">
                Masukkan koordinat manual, tempel link Google Maps, atau ambil GPS perangkat di lokasi Puskesmas lalu simpan.
              </p>
            )}
          </div>
        </div>

        {testDirectionsUrl && (
          <a
            href={testDirectionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-bold rounded-lg border border-slate-300 bg-white text-slate-900 hover:bg-slate-50 whitespace-nowrap shrink-0 shadow-xs"
          >
            <GoogleMapsPinLogo className="w-4 h-4 shrink-0" />
            <span>Uji Buka Google Maps</span>
            <ExternalLink className="w-3 h-3 text-slate-500" aria-hidden="true" />
          </a>
        )}
      </div>

      {feedback && (
        <div
          role="status"
          className={`p-3.5 rounded-xl border text-xs sm:text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Coordinate Inputs Form */}
        <form
          onSubmit={handleSaveLocation}
          className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 space-y-4"
        >
          <div className="space-y-1">
            <h3 className="text-base font-display font-bold text-slate-900">
              Pengaturan Titik Koordinat Fasilitas
            </h3>
            <p className="text-xs text-slate-500">
              Saat pasien mengetuk tombol Google Maps di portal, perangkat akan langsung membuka rute menuju koordinat ini.
            </p>
          </div>

          {/* Quick Paste Coordinates or Maps URL */}
          <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2">
            <label htmlFor="quick-paste-coords" className="block text-xs font-semibold text-slate-800">
              Tempel Cepat Koordinat atau Link Google Maps
            </label>
            <div className="flex gap-2">
              <input
                id="quick-paste-coords"
                type="text"
                value={pasteInput}
                onChange={(e) => setPasteInput(e.target.value)}
                placeholder="Mis. -2.987654, 119.765432 atau https://maps.google.com/..."
                className="flex-1 min-w-0 px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
              />
              <button
                type="button"
                onClick={handleApplyPaste}
                disabled={!pasteInput.trim()}
                className="px-3 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 shrink-0 disabled:opacity-50"
              >
                Terapkan
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleUseCurrentGps}
            disabled={geoLoading}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-lg border border-teal-300 bg-teal-50 text-teal-900 hover:bg-teal-100 min-h-[42px] disabled:opacity-60"
          >
            <LocateFixed className="w-4 h-4" aria-hidden="true" />
            <span>{geoLoading ? 'Mengambil Koordinat GPS...' : 'Ambil Koordinat GPS Perangkat Saat Ini'}</span>
          </button>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="admin-lat" className="block text-xs font-semibold text-slate-700 mb-1">
                Latitude (Lintang)
              </label>
              <input
                id="admin-lat"
                type="number"
                step="any"
                min={-90}
                max={90}
                required
                value={latInput}
                onChange={(e) => setLatInput(e.target.value)}
                placeholder="-2.987654"
                className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-300 bg-white"
              />
            </div>

            <div>
              <label htmlFor="admin-lng" className="block text-xs font-semibold text-slate-700 mb-1">
                Longitude (Bujur)
              </label>
              <input
                id="admin-lng"
                type="number"
                step="any"
                min={-180}
                max={180}
                required
                value={lngInput}
                onChange={(e) => setLngInput(e.target.value)}
                placeholder="119.765432"
                className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-300 bg-white"
              />
            </div>
          </div>

          <div>
            <label htmlFor="admin-landmark" className="block text-xs font-semibold text-slate-700 mb-1">
              Patokan / Penanda Lokasi Untuk Pasien (Opsional)
            </label>
            <input
              id="admin-landmark"
              type="text"
              maxLength={220}
              value={landmarkNote}
              onChange={(e) => setLandmarkNote(e.target.value)}
              placeholder="Mis. Di samping Kantor Kecamatan / 100 m dari Pasar"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
            />
          </div>

          <div>
            <label htmlFor="admin-address" className="block text-xs font-semibold text-slate-700 mb-1">
              Alamat Lengkap Fasilitas
            </label>
            <textarea
              id="admin-address"
              rows={2}
              maxLength={220}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
            />
          </div>

          <div className="pt-2 space-y-2.5">
            <button
              type="submit"
              disabled={saving || !draftCoords}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white rounded-lg min-h-[44px] disabled:opacity-50"
              style={{ backgroundColor: config.primaryColor }}
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{saving ? 'Menyimpan...' : 'Simpan & Publikasikan Titik Lokasi'}</span>
            </button>

            {hasSavedCoords && !confirmClearOpen && (
              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-4 text-xs font-semibold rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 min-h-[38px]"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Hapus / Nonaktifkan Titik Koordinat</span>
              </button>
            )}

            {confirmClearOpen && (
              <div className="p-3 rounded-lg border border-rose-200 bg-rose-50 space-y-2">
                <p className="text-xs font-medium text-rose-900">
                  Nonaktifkan tombol arah Google Maps pada halaman publik sampai koordinat baru dimasukkan?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleClearLocation}
                    className="flex-1 py-1.5 px-3 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-md"
                  >
                    Ya, Hapus Titik
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearOpen(false)}
                    className="flex-1 py-1.5 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}
          </div>
        </form>

        {/* Right: Direct Redirect Tester & Guide (No Embedded Maps API Required) */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-display font-bold text-slate-900">
                Pratinjau Tautan Langsung Google Maps
              </h3>
              <p className="text-xs text-slate-500">
                Mode ringan tanpa integrasi API — langsung membuka Google Maps saat diakses dari HP.
              </p>
            </div>
            {draftCoords && (
              <span className="text-xs font-mono-tabular font-semibold text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded-md">
                {formatCoordinates(draftCoords.lat, draftCoords.lng)}
              </span>
            )}
          </div>

          {draftCoords && testDirectionsUrl && testPlaceUrl ? (
            <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5 text-sky-700" aria-hidden="true" />
                </div>
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-display font-bold text-slate-900">{config.name}</p>
                  <p className="text-xs text-slate-600 leading-relaxed">{address || config.address}</p>
                  {landmarkNote && (
                    <p className="text-[11px] font-medium text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded w-fit">
                      Patokan: {landmarkNote}
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-1">
                <p className="text-[11px] font-semibold text-slate-500">URL Tujuan Google Maps:</p>
                <p className="text-xs font-mono-tabular text-slate-800 break-all">{testDirectionsUrl}</p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <a
                  href={testDirectionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold rounded-lg text-white min-h-[40px]"
                  style={{ backgroundColor: config.primaryColor }}
                >
                  <Navigation className="w-4 h-4" aria-hidden="true" />
                  <span>Uji Arahkan ke Google Maps</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-90" aria-hidden="true" />
                </a>

                <a
                  href={testPlaceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 min-h-[40px]"
                >
                  <MapPin className="w-4 h-4 text-slate-600" aria-hidden="true" />
                  <span>Lihat Pin Lokasi</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopyDirectionsLink}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 min-h-[40px]"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                      <span>Tautan Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-slate-500" aria-hidden="true" />
                      <span>Salin Tautan</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center space-y-2">
              <MapPin className="w-7 h-7 text-slate-400 mx-auto" aria-hidden="true" />
              <p className="text-sm font-semibold text-slate-800">Belum ada koordinat yang dimasukkan</p>
              <p className="text-xs text-slate-600">
                Isi Latitude &amp; Longitude di form sebelah kiri atau tempel tautan Google Maps untuk menguji tombol arah.
              </p>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs text-slate-700">
            <p className="font-bold text-slate-900">Cara Mudah Mengambil Titik Koordinat dari HP:</p>
            <ol className="list-decimal list-inside space-y-1 leading-relaxed">
              <li>Buka aplikasi <strong>Google Maps</strong> di handphone saat berada di gedung Puskesmas.</li>
              <li>Tekan lama pada posisi gedung Puskesmas hingga muncul pin merah, lalu salin angka koordinat atau pilih <strong>Bagikan → Salin Link</strong>.</li>
              <li>Tempel hasil salinan ke kolom <em>Tempel Cepat</em> di sebelah kiri, klik <strong>Terapkan</strong>, lalu <strong>Simpan</strong>.</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
};
