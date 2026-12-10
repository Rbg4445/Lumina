import { useEffect, useRef, useState } from 'react';
import { config } from '../config';

const STICKER_SERVER = config.updateUrl;

interface StickerInfo {
  id: string;
  file: string;
  url: string;
}

interface Props {
  onSelect: (url: string, name: string) => void;
  onClose: () => void;
}

export function StickerPicker({ onSelect, onClose }: Props) {
  const [stickers, setStickers] = useState<StickerInfo[]>([]);
  const [uploading, setUploading] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadStickers = async () => {
    try {
      const res = await fetch(STICKER_SERVER + '/stickers/list');
      const list = await res.json() as StickerInfo[];
      setStickers(list);
    } catch {}
  };

  useEffect(() => {
    loadStickers();
  }, []);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [onClose]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const file = files[0];
    
    const LIMIT = 1.5 * 1024 * 1024; // 1.5 MB
    if (file.size > LIMIT) {
      alert("Dosya boyutu çok büyük! Özel çıkartma/emojiler maksimum 1.5 MB boyutunda olmalıdır.");
      e.target.value = '';
      return;
    }

    setUploading(true);
    try {
      const res = await fetch(STICKER_SERVER + '/upload_sticker?name=' + encodeURIComponent(file.name), {
        method: 'POST', body: file,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      await loadStickers();
    } catch (err: any) {
      console.error('Sticker upload failed:', err);
      alert('Çıkartma yüklenemedi: ' + (err.message || err));
    }
    setUploading(false);
    e.target.value = '';
  };

  return (
    <div ref={ref} className="sticker-picker">
      <div className="sticker-picker-header">Çıkartmalar</div>
      <div className="sticker-grid">
        {stickers.map((s) => (
          <div
            key={s.id}
            className="sticker-item"
            onClick={() => onSelect(STICKER_SERVER + s.url, s.file)}
            title={s.id}
          >
            <img src={STICKER_SERVER + s.url} alt={s.id} />
          </div>
        ))}
      </div>
      <div className="sticker-upload-area">
        <input ref={fileRef} type="file" accept="image/png,image/svg+xml,image/webp,image/gif" style={{ display: 'none' }} onChange={handleUpload} />
        <button className="sticker-upload-btn" onClick={() => fileRef.current?.click()} disabled={uploading}>
          {uploading ? 'Yükleniyor...' : '+ Çıkartma Ekle'}
        </button>
      </div>
    </div>
  );
}