import { NotificationPopover } from './NotificationPopover';
import { Capacitor } from '@capacitor/core';
import { Icons } from './Icons';
import { useStore } from '../store';

export function Titlebar() {
  const minimize = () => window.electronAPI?.minimize();
  const maximize = () => window.electronAPI?.maximize();
  const close = () => window.electronAPI?.close();
  
  const isMobile = Capacitor.isNativePlatform();
  const setShowSidebar = useStore((s) => s.setShowSidebar || (() => {})); // We'll add this to store soon
  const showSidebar = useStore((s) => s.showSidebar || false);

  return (
    <div className="titlebar">
      {isMobile && (
        <button 
          className="titlebar-btn" 
          onClick={() => setShowSidebar(!showSidebar)}
          style={{ marginRight: 8, padding: '0 8px' }}
        >
          <Icons.Menu size={20} />
        </button>
      )}
      <span className="titlebar-title">Lumina</span>
      <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 4 }}>
        <NotificationPopover />
        {!isMobile && (
          <div className="titlebar-controls">
            <button className="titlebar-btn" onClick={minimize}>─</button>
            <button className="titlebar-btn" onClick={maximize}>□</button>
            <button className="titlebar-btn close" onClick={close}>✕</button>
          </div>
        )}
      </div>
    </div>
  );
}
