'use client';

import { useState, useEffect } from 'react';
import {
  fetchOfficialWhatsAppNumber,
  formatPhoneNumber,
  generateQuickChatLink,
  getOfficialWhatsAppNumber,
} from './api';

export function useWhatsAppNumber() {
  const [whatsappNumber, setWhatsappNumber] = useState<string>('94770000000');

  useEffect(() => {
    // Immediately apply local value if present
    setWhatsappNumber(getOfficialWhatsAppNumber());

    // Sync with server DB / settings API
    fetchOfficialWhatsAppNumber().then(({ whatsappNumber: synced }) => {
      if (synced) setWhatsappNumber(synced);
    });

    const handleUpdate = () => {
      setWhatsappNumber(getOfficialWhatsAppNumber());
    };

    window.addEventListener('opv_whatsapp_updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener('opv_whatsapp_updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  return {
    whatsappNumber,
    formattedNumber: formatPhoneNumber(whatsappNumber),
    getQuickLink: (msg?: string) => generateQuickChatLink(msg, whatsappNumber),
  };
}
