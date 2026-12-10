/**
 * useLocalSettings – Belgeler/RBG-Panel-Settings/settings.json üzerinden
 * kalıcı kişisel ayarları okuyup yazan hook.
 *
 * Kullanım:
 *   const [volume, setVolume] = useLocalSettings<number>('soundboardVolume', 40);
 *
 * Electron ortamında IPC ile dosyaya yazar. Tarayıcı/dev ortamında
 * localStorage'a düşer.
 */
import { useState, useEffect, useCallback } from 'react';
import type { ElectronAPI } from '../types';

type Serializable = string | number | boolean | null | object;

/**
 * Tek bir ayar anahtarı için `useState` benzeri hook.
 * Değer her değiştiğinde arka planda diske kaydedilir.
 */
export function useLocalSettings<T extends Serializable>(
  key: string,
  defaultValue: T
): [T, (value: T) => void] {
  const [value, setValueState] = useState<T>(defaultValue);
  const [loaded, setLoaded] = useState(false);

  // İlk yükleme: Electron veya localStorage'dan oku
  useEffect(() => {
    async function load() {
      try {
        if (window.electronAPI?.loadSettings) {
          const all = await window.electronAPI.loadSettings();
          if (key in all) {
            setValueState(all[key] as T);
          }
        } else {
          // Fallback: localStorage
          const stored = localStorage.getItem(`rbg_settings_${key}`);
          if (stored !== null) {
            setValueState(JSON.parse(stored) as T);
          }
        }
      } catch (e) {
        // sessizce varsayılana dön
      } finally {
        setLoaded(true);
      }
    }
    load();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Değeri set et ve kaydet
  const setValue = useCallback(
    (newValue: T) => {
      setValueState(newValue);
      try {
        if (window.electronAPI?.saveSettings) {
          window.electronAPI.saveSettings({ [key]: newValue });
        } else {
          localStorage.setItem(`rbg_settings_${key}`, JSON.stringify(newValue));
        }
      } catch (e) {
        // sessizce ignore
      }
    },
    [key]
  );

  return [loaded ? value : defaultValue, setValue];
}
