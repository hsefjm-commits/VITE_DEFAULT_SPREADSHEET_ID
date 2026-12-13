import React from 'react';
import { Eye, Footprints, Hand, HardHat, Shield, Wind } from 'lucide-react';
import imgHelmet from '../assets/images/apd_safety_helmet_1797053228018.jpg';
import imgAcidHood from '../assets/images/apd_acid_hood_1797053228667.jpg';
import imgWeldingGoggles from '../assets/images/apd_welding_goggles_1797053228168.jpg';
import imgRespirator from '../assets/images/apd_half_respirator_1797053230222.jpg';
import imgWeldingGloves from '../assets/images/apd_welding_gloves_1797053228674.jpg';
import imgChemicalBoots from '../assets/images/apd_chemical_boots_1797053230738.jpg';

const CATALOG_IMAGES_STORAGE_KEY = 'hse_k3_apd_catalog_images_v1';

export interface ApdVisualMeta {
  label: string;
  standard: string;
  imageSrc: string;
  isCustom: boolean;
  Icon: React.ComponentType<{ className?: string }>;
}

export function loadCatalogImages(): Record<string, string> {
  try {
    const raw = localStorage.getItem(CATALOG_IMAGES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, string>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveCatalogImages(map: Record<string, string>): void {
  try {
    localStorage.setItem(CATALOG_IMAGES_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function resolveApdVisualMeta(
  kodeApd: string,
  namaProduct: string,
  customImages?: Record<string, string>
): ApdVisualMeta {
  const customSrc = customImages?.[kodeApd];
  const text = `${kodeApd} ${namaProduct}`.toLowerCase();

  let fallback: Omit<ApdVisualMeta, 'isCustom'> = {
    label: 'Alat Pelindung Diri',
    standard: 'SNI · ISO 45001 Certified',
    imageSrc: imgHelmet,
    Icon: Shield,
  };

  if (text.includes('hood') || text.includes('acid') || text.includes('-a.5')) {
    fallback = {
      label: 'Pelindung Kepala & Kimia',
      standard: 'EN 166 · ANSI Z87.1 · SNI',
      imageSrc: imgAcidHood,
      Icon: HardHat,
    };
  } else if (text.includes('helmet') || text.includes('helm') || text.includes('-a.')) {
    fallback = {
      label: 'Pelindung Kepala',
      standard: 'ANSI Z89.1 · SNI ISO 3873',
      imageSrc: imgHelmet,
      Icon: HardHat,
    };
  } else if (text.includes('glass') || text.includes('goggle') || text.includes('-b.')) {
    fallback = {
      label: 'Pelindung Mata & Las',
      standard: 'ANSI Z87.1 Shade 10 · EN 169',
      imageSrc: imgWeldingGoggles,
      Icon: Eye,
    };
  } else if (
    text.includes('respirator') ||
    text.includes('mask') ||
    text.includes('cartridge') ||
    text.includes('-c.')
  ) {
    fallback = {
      label: 'Pelindung Pernapasan',
      standard: 'NIOSH · EN 140 / 14387',
      imageSrc: imgRespirator,
      Icon: Wind,
    };
  } else if (text.includes('earplug') || text.includes('earmuff') || text.includes('-d.')) {
    fallback = {
      label: 'Pelindung Pendengaran',
      standard: 'ANSI S3.19 · EN 352-2',
      imageSrc: imgHelmet,
      Icon: Shield,
    };
  } else if (text.includes('glove') || text.includes('sarung') || text.includes('-e.')) {
    fallback = {
      label: 'Pelindung Tangan',
      standard: 'EN 388 · EN 407 Heavy Duty',
      imageSrc: imgWeldingGloves,
      Icon: Hand,
    };
  } else if (
    text.includes('harness') ||
    text.includes('lanyard') ||
    text.includes('vest') ||
    text.includes('suit') ||
    text.includes('-f.')
  ) {
    fallback = {
      label: 'Pelindung Tubuh & Ketinggian',
      standard: 'EN 361 · ANSI Z359 · EN ISO 20471',
      imageSrc: imgAcidHood,
      Icon: Shield,
    };
  } else if (
    text.includes('boot') ||
    text.includes('shoe') ||
    text.includes('sepatu') ||
    text.includes('-g.')
  ) {
    fallback = {
      label: 'Pelindung Kaki',
      standard: 'EN ISO 20345 S5 · SNI 7079',
      imageSrc: imgChemicalBoots,
      Icon: Footprints,
    };
  }

  return {
    ...fallback,
    imageSrc: customSrc || fallback.imageSrc,
    isCustom: Boolean(customSrc),
  };
}

/** Compress and resize uploaded product photo to a lightweight 4:3-friendly JPEG data URL for reliable TV & localStorage use */
export function compressCatalogImageFile(file: File, maxWidth = 800, maxHeight = 600): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Berkas bukan gambar yang valid.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.fillStyle = '#0B1D2C';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
