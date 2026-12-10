import React, { useState, useEffect, useRef } from 'react';
import { Icons } from './Icons';
import type { Server } from '../types';
import ws from '../ws';
import { RoleSettingsModal } from './RoleSettingsModal';
import { config } from '../config';
import { serverIconUrl } from './Avatar';
import { useStore } from '../store';

interface ServerSettingsModalProps {
  server: Server;
  onClose: () => void;
}

const DEFAULT_BANNER_GRADIENTS = [
  'linear-gradient(135deg, #2d382b 0%, #1e241c 100%)',
  'linear-gradient(135deg, #ff2a8d 0%, #ff523b 100%)',
  'linear-gradient(135deg, #ff3b30 0%, #ff8330 100%)',
  'linear-gradient(135deg, #ff9500 0%, #ffcc00 100%)',
  'linear-gradient(135deg, #ffcc00 0%, #f7e066 100%)',
  'linear-gradient(135deg, #af52de 0%, #5856d6 100%)',
  'linear-gradient(135deg, #007aff 0%, #5ac8fa 100%)',
  'linear-gradient(135deg, #34c759 0%, #30d158 100%)',
  'linear-gradient(135deg, #5856d6 0%, #34c759 100%)',
  'linear-gradient(135deg, #2c2c2e 0%, #1c1c1e 100%)',
];

const DEFAULT_FEATURES = ['Valorant', 'GTA V', 'eFootball', 'Counter Strike', 'Minecraft'];

export function ServerSettingsModal({ server, onClose }: ServerSettingsModalProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'roles' | 'members' | 'channels' | 'invites'>('overview');
  const [serverName, setServerName] = useState(server.name);
  const [description, setDescription] = useState('Raylı Sistemlerrrrrr <3');
  const [selectedGradient, setSelectedGradient] = useState(DEFAULT_BANNER_GRADIENTS[0]);
  const [features, setFeatures] = useState<string[]>(DEFAULT_FEATURES);
  const [newFeatureInput, setNewFeatureInput] = useState('');

  const [roles, setRoles] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [invites, setInvites] = useState<any[]>([]);
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [owner, setOwner] = useState<string>('');
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [iconPreview, setIconPreview] = useState<string>(serverIconUrl(server.id));
  const [iconError, setIconError] = useState(false);
  const [uploadingIcon, setUploadingIcon] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (activeTab === 'roles') {
      ws.send('get_roles', { server_id: server.id });
      const unsub = ws.on<any>('roles', (d) => {
        if (Array.isArray(d.roles)) setRoles(d.roles);
        unsub();
      });
    }
    if (activeTab === 'members') {
      ws.send('get_server_info', { server_id: server.id });
      ws.send('get_members', { server_id: server.id });
      ws.send('get_roles', { server_id: server.id });
      const unsub1 = ws.on<any>('server_info', (d) => {
        if (d.owner) setOwner(d.owner);
        unsub1();
      });
      const unsub2 = ws.on<any>('members', (d) => {
        if (Array.isArray(d.members)) setMembers(d.members);
        unsub2();
      });
      const unsub3 = ws.on<any>('roles', (d) => {
        if (Array.isArray(d.roles)) setRoles(d.roles);
        unsub3();
      });
    }
    if (activeTab === 'invites') {
      ws.send('get_server_invites', { server_id: server.id });
      const unsub = ws.on<any>('server_invites', (d) => {
        if (Array.isArray(d.invites)) setInvites(d.invites);
        unsub();
      });
    }
  }, [activeTab, server.id]);

  const handleSaveOverview = async () => {
    ws.send('update_server_settings', {
      server_id: server.id,
      name: serverName,
    });
    if (iconFile) {
      setUploadingIcon(true);
      try {
        await fetch(`${config.updateUrl}/upload_server_icon?server_id=${server.id}`, {
          method: 'POST',
          body: iconFile,
        });
      } catch (e) {
        console.error('Server icon upload failed:', e);
      }
      setUploadingIcon(false);
    }
    alert('Ayarlar kaydedildi!');
  };

  const handleRemoveFeature = (feat: string) => {
    setFeatures(features.filter((f) => f !== feat));
  };

  const handleAddFeature = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFeatureInput.trim()) return;
    if (features.length >= 5) {
      alert('Maksimum 5 özellik eklenebilir.');
      return;
    }
    setFeatures([...features, newFeatureInput.trim()]);
    setNewFeatureInput('');
  };

  const handleKick = (username: string) => {
    if (!confirm(`${username} kullanıcısını sunucudan atmak istediğinize emin misiniz?`)) return;
    ws.send('kick_member', { server_id: server.id, username });
    setMembers(members.filter(m => m.username !== username));
  };

  const handleTransfer = (username: string) => {
    if (!confirm(`Sunucu sahipliğini ${username} kullanıcısına devretmek istediğinize emin misiniz?`)) return;
    ws.send('transfer_ownership', { server_id: server.id, new_owner: username });
    setOwner(username);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: '#111214',
        zIndex: 10000,
        display: 'flex',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
      }}
    >
      {/* Left Sidebar */}
      <div 
        style={{ 
          width: '260px', 
          background: '#1e1f22', 
          display: 'flex', 
          flexDirection: 'column',
          alignItems: 'flex-end',
          padding: '60px 16px 24px',
          overflowY: 'auto',
          borderRight: '1px solid rgba(255,255,255,0.04)'
        }}
      >
        <div style={{ width: 210 }}>
          <div style={{ padding: '0 10px', marginBottom: 12, fontSize: 13, fontWeight: 700, color: '#f2f3f5', letterSpacing: '0.5px' }}>
            • ({server.name}) •
          </div>
          
          <div style={{ fontSize: 11, fontWeight: 700, color: '#949ba4', padding: '8px 10px 4px', textTransform: 'uppercase' }}>SUNUCU</div>
          <div 
            className={`channel-item ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
            style={{ marginBottom: 2 }}
          >
            Sunucu Profili
          </div>
          <div className="channel-item" style={{ marginBottom: 2, opacity: 0.6 }}>Sunucu Etiketi</div>
          <div className="channel-item" style={{ marginBottom: 2, opacity: 0.6 }}>Katılım</div>
          <div className="channel-item" style={{ marginBottom: 2, opacity: 0.6 }}>Takviye Avantajları</div>

          <div style={{ fontSize: 11, fontWeight: 700, color: '#949ba4', padding: '12px 10px 4px', textTransform: 'uppercase' }}>İFADE</div>
          <div className="channel-item" style={{ marginBottom: 2, opacity: 0.6 }}>Emoji</div>
          <div className="channel-item" style={{ marginBottom: 2, opacity: 0.6 }}>Çıkartmalar</div>
          <div className="channel-item" style={{ marginBottom: 2, opacity: 0.6 }}>Ses Paneli</div>

          <div style={{ fontSize: 11, fontWeight: 700, color: '#949ba4', padding: '12px 10px 4px', textTransform: 'uppercase' }}>KİŞİLER</div>
          <div 
            className={`channel-item ${activeTab === 'members' ? 'active' : ''}`}
            onClick={() => setActiveTab('members')}
            style={{ marginBottom: 2 }}
          >
            Üyeler
          </div>
          <div 
            className={`channel-item ${activeTab === 'roles' ? 'active' : ''}`}
            onClick={() => setActiveTab('roles')}
            style={{ marginBottom: 2 }}
          >
            Roller
          </div>
          <div 
            className={`channel-item ${activeTab === 'invites' ? 'active' : ''}`}
            onClick={() => setActiveTab('invites')}
            style={{ marginBottom: 2 }}
          >
            Davetler
          </div>
          <div 
            className={`channel-item ${activeTab === 'channels' ? 'active' : ''}`}
            onClick={() => setActiveTab('channels')}
            style={{ marginBottom: 2 }}
          >
            Erişim (Kanallar)
          </div>

          <div style={{ fontSize: 11, fontWeight: 700, color: '#949ba4', padding: '12px 10px 4px', textTransform: 'uppercase' }}>MODERASYON</div>
          <div className="channel-item" style={{ marginBottom: 2, opacity: 0.6 }}>Güvenlik Kurulumu</div>
          <div className="channel-item" style={{ marginBottom: 2, opacity: 0.6 }}>Denetim Kaydı</div>
          <div className="channel-item" style={{ marginBottom: 2, opacity: 0.6 }}>Yasaklar</div>

          <div style={{ height: 1, background: 'rgba(255,255,255,0.06)', margin: '12px 10px' }} />

          <div 
            className="channel-item"
            style={{ color: '#ff4757', fontWeight: 600 }}
            onClick={() => {
              if (confirm('Bu sunucuyu tamamen silmek istediğinize emin misiniz? Bu işlem geri alınamaz.')) {
                ws.send('delete_server', { server_id: server.id });
                onClose();
              }
            }}
          >
            Sunucuyu Sil
          </div>
        </div>
      </div>

      {/* Right Content Area */}
      <div 
        style={{ 
          flex: 1, 
          background: '#313338', 
          padding: '60px 40px',
          position: 'relative',
          overflowY: 'auto',
          height: '100vh',
        }}
      >
        {/* Close Button */}
        <div 
          onClick={onClose}
          style={{
            position: 'absolute',
            top: 60,
            right: 40,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            cursor: 'pointer',
            color: '#949ba4',
            zIndex: 10
          }}
        >
          <div style={{ width: 36, height: 36, border: '2px solid #949ba4', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icons.X size={18} />
          </div>
          <span style={{ fontSize: 11, marginTop: 4, fontWeight: 700 }}>ESC</span>
        </div>

        {activeTab === 'overview' && (
          <div>
            <h2 style={{ fontSize: 20, fontWeight: 700, color: '#f2f3f5', marginBottom: 4 }}>Sunucu Profili</h2>
            <p style={{ color: '#949ba4', fontSize: 13, marginBottom: 28, maxWidth: 600, lineHeight: 1.4 }}>
              Sunucunun davet bağlantılarında, etkinse Sunucu Keşfi'nde ve Duyuru Kanalı mesajlarında nasıl görüneceğini özelleştir.
            </p>

            <div style={{ display: 'flex', gap: 48, alignItems: 'flex-start' }}>
              {/* Left Column Controls */}
              <div style={{ width: 520, display: 'flex', flexDirection: 'column', gap: 24 }}>
                {/* Server Name */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#b5bac1', textTransform: 'uppercase' }}>AD</label>
                  <input 
                    type="text" 
                    value={serverName}
                    onChange={(e) => setServerName(e.target.value)}
                    style={{
                      background: '#1e1f22',
                      border: 'none',
                      padding: '12px 14px',
                      borderRadius: 4,
                      color: '#dbdee1',
                      fontSize: 15,
                      outline: 'none'
                    }}
                  />
                </div>

                <div style={{ height: 1, background: 'rgba(255,255,255,0.06)' }} />

                {/* Server Icon Uploader */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#b5bac1', textTransform: 'uppercase' }}>SİMGE</label>
                  <p style={{ color: '#949ba4', fontSize: 12, margin: 0 }}>En az 512x512 boyutlarında bir görsel kullanmanı öneririz.</p>
                  
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setIconFile(file);
                        setIconPreview(URL.createObjectURL(file));
                        setIconError(false);
                      }
                    }}
                  />

                  <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginTop: 8 }}>
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      style={{
                        background: '#5865f2',
                        color: '#fff',
                        border: 'none',
                        padding: '10px 18px',
                        borderRadius: 4,
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      Sunucu Simgesini Değiştir
                    </button>
                    <button
                      onClick={() => { setIconFile(null); setIconError(true); }}
                      style={{
                        background: 'transparent',
                        color: '#da373c',
                        border: 'none',
                        padding: '8px 12px',
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      Simgeyi Kaldır
                    </button>
                  </div>
                </div>

                <div style={{ height: 1, background: 'rgba(255,255,255,0.06)' }} />

                {/* Banner Gradient Colors */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#b5bac1', textTransform: 'uppercase' }}>AFİŞ</label>
                  <p style={{ color: '#949ba4', fontSize: 12, margin: 0 }}>Sunucu profilinde üstte görüntülenecek afiş rengini seçin.</p>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10, marginTop: 8 }}>
                    {DEFAULT_BANNER_GRADIENTS.map((grad, i) => (
                      <div
                        key={i}
                        onClick={() => setSelectedGradient(grad)}
                        style={{
                          height: 54,
                          borderRadius: 8,
                          background: grad,
                          cursor: 'pointer',
                          border: selectedGradient === grad ? '3px solid #ffffff' : '2px solid transparent',
                          boxShadow: selectedGradient === grad ? '0 0 12px rgba(255,255,255,0.4)' : 'none',
                          transition: 'all 0.15s ease'
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div style={{ height: 1, background: 'rgba(255,255,255,0.06)' }} />

                {/* Features Tags */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#b5bac1', textTransform: 'uppercase' }}>ÖZELLİKLER</label>
                  <p style={{ color: '#949ba4', fontSize: 12, margin: 0 }}>Sunucunun ilgi alanlarını ve kişiliğini sergilemek için en fazla 5 özellik ekle.</p>
                  
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                    {features.map((feat) => (
                      <div
                        key={feat}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          background: '#1e1f22',
                          border: '1px solid rgba(255,255,255,0.08)',
                          padding: '6px 12px',
                          borderRadius: 6,
                          fontSize: 13,
                          color: '#dbdee1',
                          fontWeight: 600
                        }}
                      >
                        <span>🤍 {feat}</span>
                        <span
                          onClick={() => handleRemoveFeature(feat)}
                          style={{ cursor: 'pointer', color: '#949ba4', fontSize: 12, fontWeight: 'bold' }}
                        >
                          ✕
                        </span>
                      </div>
                    ))}
                  </div>

                  {features.length < 5 && (
                    <form onSubmit={handleAddFeature} style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                      <input
                        type="text"
                        placeholder="Özellik ekle (örn: Valorant)"
                        value={newFeatureInput}
                        onChange={(e) => setNewFeatureInput(e.target.value)}
                        style={{
                          flex: 1,
                          background: '#1e1f22',
                          border: 'none',
                          padding: '8px 12px',
                          borderRadius: 4,
                          color: '#dbdee1',
                          fontSize: 13,
                          outline: 'none'
                        }}
                      />
                      <button
                        type="submit"
                        style={{
                          background: '#4e5058',
                          color: '#fff',
                          border: 'none',
                          padding: '8px 14px',
                          borderRadius: 4,
                          fontSize: 13,
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                      >
                        Ekle
                      </button>
                    </form>
                  )}
                </div>

                <div style={{ height: 1, background: 'rgba(255,255,255,0.06)' }} />

                {/* Description Textarea */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#b5bac1', textTransform: 'uppercase' }}>AÇIKLAMA</label>
                  <p style={{ color: '#949ba4', fontSize: 12, margin: 0 }}>Sunucun nasıl başladı? İnsanlar neden katılmalı?</p>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                    style={{
                      background: '#1e1f22',
                      border: 'none',
                      padding: '12px 14px',
                      borderRadius: 4,
                      color: '#dbdee1',
                      fontSize: 14,
                      outline: 'none',
                      resize: 'none'
                    }}
                  />
                </div>

                {/* Save Bar */}
                <div style={{ marginTop: 8 }}>
                  <button 
                    onClick={handleSaveOverview}
                    style={{
                      background: '#5865f2',
                      color: '#fff',
                      border: 'none',
                      padding: '12px 24px',
                      borderRadius: 4,
                      fontSize: 14,
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    Değişiklikleri Kaydet
                  </button>
                </div>
              </div>

              {/* Right Column Live Preview Card (Discord Card Preview) */}
              <div style={{ width: 320, flexShrink: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#b5bac1', marginBottom: 12, textTransform: 'uppercase' }}>
                  ÖN İZLEME
                </div>

                <div
                  style={{
                    width: '100%',
                    background: '#111214',
                    borderRadius: 16,
                    overflow: 'hidden',
                    boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
                    border: '1px solid rgba(255,255,255,0.06)',
                    position: 'relative'
                  }}
                >
                  {/* Top Banner */}
                  <div
                    style={{
                      height: 110,
                      background: selectedGradient,
                      position: 'relative'
                    }}
                  />

                  {/* Avatar Icon */}
                  <div
                    style={{
                      width: 80,
                      height: 80,
                      borderRadius: '50%',
                      background: '#1e1f22',
                      border: '6px solid #111214',
                      position: 'absolute',
                      top: 60,
                      left: 16,
                      overflow: 'hidden',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    {!iconError ? (
                      <img
                        src={iconPreview}
                        alt={serverName}
                        onError={() => setIconError(true)}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      <span style={{ fontWeight: 800, fontSize: 24, color: 'var(--brand)' }}>
                        {serverName.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>

                  {/* Card Content */}
                  <div style={{ padding: '48px 16px 20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 18, fontWeight: 700, color: '#f2f3f5' }}>• ({serverName}) •</span>
                      <span>🌸</span>
                    </div>

                    <div style={{ fontSize: 12, color: '#b5bac1', marginTop: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#23a55a' }} />
                      <span>9 Çevrim İçi</span>
                      <span>•</span>
                      <span>31 Üye</span>
                    </div>

                    <div style={{ fontSize: 12, color: '#949ba4', marginTop: 2 }}>
                      Oluşturulma: Eki 2020
                    </div>

                    <div style={{ fontSize: 13, color: '#dbdee1', marginTop: 12, lineHeight: 1.4 }}>
                      {description || 'Henüz açıklama eklenmedi.'}
                    </div>

                    {/* Feature Tag Pills */}
                    {features.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 16 }}>
                        {features.map((f) => (
                          <div
                            key={f}
                            style={{
                              background: '#2b2d31',
                              borderRadius: 14,
                              padding: '4px 10px',
                              fontSize: 11,
                              color: '#dbdee1',
                              fontWeight: 600,
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4
                            }}
                          >
                            <span>🤍</span> {f}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'roles' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <h2 style={{ fontSize: 20, fontWeight: 700, color: '#fff', margin: 0 }}>Roller</h2>
              <button 
                onClick={() => setShowRoleModal(true)}
                style={{
                  background: '#5865f2', color: '#fff', border: 'none',
                  padding: '8px 16px', borderRadius: 4, fontSize: 14, fontWeight: 600,
                  cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6
                }}
              >
                <Icons.Plus size={14} /> Rol Oluştur
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {roles.map((r) => (
                <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', background: '#1e1f22', borderRadius: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 12, height: 12, borderRadius: '50%', background: r.color || '#949ba4' }} />
                    <span style={{ color: '#dbdee1', fontWeight: 600 }}>{r.name}</span>
                    <span style={{ color: '#949ba4', fontSize: 12 }}>{r.permissions?.toString(16) || '0'} yetki</span>
                  </div>
                  <button 
                    onClick={() => setShowRoleModal(true)}
                    style={{ background: 'none', border: 'none', color: '#949ba4', cursor: 'pointer', padding: 4 }}
                  >
                    <Icons.Settings size={14} />
                  </button>
                </div>
              ))}
            </div>

            {showRoleModal && (
              <div className="modal-overlay" style={{
                position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
                background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 11000
              }}>
                <div style={{ background: 'var(--bg-primary)', borderRadius: 8, padding: 0, maxWidth: 650, width: '90%', maxHeight: '90vh', overflow: 'hidden' }}>
                  <RoleSettingsModal server_id={server.id} onClose={() => { setShowRoleModal(false); ws.send('get_roles', { server_id: server.id }); }} />
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'members' && (
          <div>
            <h2 style={{ fontSize: 20, fontWeight: 700, color: '#fff', marginBottom: 24 }}>Üyeler ({members.length})</h2>
            {owner && <p style={{ color: '#949ba4', fontSize: 13, marginBottom: 16 }}>Sahip: <strong style={{ color: '#dbdee1' }}>{owner}</strong></p>}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {members.map((m) => (
                <div key={m.username} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', background: '#1e1f22', borderRadius: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 32, height: 32, borderRadius: '50%', background: '#5865f2', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700, fontSize: 14 }}>
                      {m.username?.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <span style={{ color: '#dbdee1', fontWeight: 600 }}>{m.username}</span>
                      {m.username === owner && <span style={{ marginLeft: 8, fontSize: 11, color: '#faa61a', background: 'rgba(250,166,26,0.15)', padding: '2px 6px', borderRadius: 4 }}>SAHİP</span>}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {m.username !== owner && (
                      <>
                        <button 
                          onClick={() => handleTransfer(m.username)}
                          style={{ background: 'none', border: '1px solid rgba(255,255,255,0.1)', color: '#faa61a', padding: '6px 10px', borderRadius: 4, cursor: 'pointer', fontSize: 12 }}
                          title="Sahipliği Devret"
                        >
                          Devret
                        </button>
                        <button 
                          onClick={() => handleKick(m.username)}
                          style={{ background: 'none', border: '1px solid rgba(255,255,255,0.1)', color: '#ff4757', padding: '6px 10px', borderRadius: 4, cursor: 'pointer', fontSize: 12 }}
                          title="Sunucudan At"
                        >
                          At
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'channels' && (
          <div>
            <h2 style={{ fontSize: 20, fontWeight: 700, color: '#fff', marginBottom: 24 }}>Kanallar</h2>
            <p style={{ color: '#949ba4', fontSize: 13, marginBottom: 16 }}>Sunucunuzdaki metin ve ses kanallarının yönetimi.</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {useStore.getState().channels.map((c: any) => (
                <div key={c.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', background: '#1e1f22', borderRadius: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {c.type === 'voice' ? <Icons.Volume2 size={16} color="var(--brand)" /> : <Icons.Hash size={16} color="var(--text-muted)" />}
                    <span style={{ color: '#dbdee1', fontWeight: 600 }}>{c.name}</span>
                    <span style={{ fontSize: 11, color: '#949ba4', background: 'rgba(255,255,255,0.05)', padding: '2px 6px', borderRadius: 4 }}>
                      {c.category || 'Kanallar'}
                    </span>
                  </div>
                  {c.name !== 'genel-sohbet' && c.name !== 'sesli-oda' && (
                    <button
                      onClick={() => {
                        if (confirm(`${c.name} kanalını silmek istediğinize emin misiniz?`)) {
                          ws.send('delete_channel', { name: c.name });
                        }
                      }}
                      style={{ background: 'none', border: 'none', color: '#ff4757', cursor: 'pointer', padding: 4 }}
                      title="Kanalı Sil"
                    >
                      <Icons.Trash size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'invites' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <h2 style={{ fontSize: 20, fontWeight: 700, color: '#fff', margin: 0 }}>Davet Bağlantıları</h2>
              <button
                onClick={() => {
                  ws.send('create_invite', { server_id: server.id });
                  ws.send('get_server_invites', { server_id: server.id });
                }}
                style={{
                  background: '#5865f2', color: '#fff', border: 'none',
                  padding: '8px 16px', borderRadius: 4, fontSize: 14, fontWeight: 600,
                  cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6
                }}
              >
                <Icons.Plus size={14} /> Yeni Davet Kodu Üret
              </button>
            </div>
            <p style={{ color: '#949ba4', fontSize: 13, marginBottom: 16 }}>
              Sunucunuz için aktif olan davet bağlantıları:
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {invites.length === 0 ? (
                <div style={{ padding: 24, textAlign: 'center', color: '#949ba4', background: '#1e1f22', borderRadius: 8 }}>
                  Henüz aktif bir davet bağlantısı oluşturulmamış.
                </div>
              ) : (
                invites.map((inv: any) => (
                  <div key={inv.code} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', background: '#1e1f22', borderRadius: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <code style={{ fontSize: 16, fontWeight: 700, color: '#5865f2', letterSpacing: 1 }}>{inv.code}</code>
                      <span style={{ color: '#949ba4', fontSize: 12 }}>rbgprojects.xyz/invite/{inv.code}</span>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(`rbgprojects.xyz/invite/${inv.code}`);
                          alert('Davet bağlantısı kopyalandı!');
                        }}
                        style={{ background: 'none', border: '1px solid rgba(255,255,255,0.1)', color: '#dbdee1', padding: '6px 12px', borderRadius: 4, cursor: 'pointer', fontSize: 12 }}
                      >
                        Kopyala
                      </button>
                      <button
                        onClick={() => {
                          ws.send('delete_invite', { code: inv.code, server_id: server.id });
                          setInvites(invites.filter(i => i.code !== inv.code));
                        }}
                        style={{ background: 'none', border: 'none', color: '#ff4757', padding: '6px 8px', borderRadius: 4, cursor: 'pointer', fontSize: 12 }}
                        title="Davet Bağlantısını Sil"
                      >
                        <Icons.Trash size={14} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
