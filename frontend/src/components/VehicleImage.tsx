'use client';

import React, { useState, useEffect } from 'react';
import {
  DEFAULT_VEHICLE_FALLBACK_IMAGE,
  getProxiedImageUrl,
  isExternalHttpUrl,
  normalizeImageUrl,
} from '../lib/image';

interface VehicleImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
  useFallbackOnFinalError?: boolean;
  fallbackSrc?: string;
  onLoadSuccess?: () => void;
  onFinalError?: () => void;
}

/**
 * Renders any vehicle photo URL reliably:
 * 1. Normalizes Google Drive / Dropbox / Imgur / Google Images links.
 * 2. Tries direct load with referrerPolicy="no-referrer" (avoids hotlink blocks).
 * 3. Automatically retries through /api/image-proxy if direct load is blocked by CORS/Referer.
 * 4. Optionally falls back cleanly or notifies parent on unrecoverable failure.
 */
export default function VehicleImage({
  src,
  alt,
  className = '',
  loading = 'lazy',
  useFallbackOnFinalError = true,
  fallbackSrc = DEFAULT_VEHICLE_FALLBACK_IMAGE,
  onLoadSuccess,
  onFinalError,
}: VehicleImageProps) {
  const normalized = normalizeImageUrl(src);
  const [stage, setStage] = useState<'direct' | 'proxy' | 'fallback'>('direct');

  useEffect(() => {
    setStage('direct');
  }, [normalized]);

  if (!normalized) {
    if (!useFallbackOnFinalError) return null;
    return <img src={fallbackSrc} alt={alt} className={className} loading={loading} />;
  }

  let currentSrc = normalized;
  if (stage === 'proxy') {
    currentSrc = getProxiedImageUrl(normalized);
  } else if (stage === 'fallback') {
    currentSrc = fallbackSrc;
  }

  const handleError = () => {
    if (stage === 'direct' && isExternalHttpUrl(normalized)) {
      setStage('proxy');
      return;
    }

    if (stage !== 'fallback') {
      if (useFallbackOnFinalError) {
        setStage('fallback');
      }
      onFinalError?.();
    }
  };

  return (
    <img
      key={`${stage}-${currentSrc}`}
      src={currentSrc}
      alt={alt}
      className={className}
      loading={loading}
      referrerPolicy="no-referrer"
      onLoad={() => onLoadSuccess?.()}
      onError={handleError}
    />
  );
}
