import { useState, useEffect } from 'react';
import ws from '../ws';
import { useStore } from '../store';
import { Icons } from './Icons';
import { channelDisplayName } from '../utils';
import { config } from '../config';

export function ModerationPanel() {
  const user = useStore((s) => s.user);
  const activeServerId = useStore((s) => s.activeServerId);
  const [activeSubTab, setActiveSubTab] = useState<'moderation' | 'admin'>('moderation');
  
  // Admin Inner Tabs
  const [adminInnerTab, setAdminInnerTab] = useState<'status' | 'users' | 'bans' | 'channels' | 'logs'>('status');
  
  const [pendingUsers, setPendingUsers] = useState<string[]>([]);
  
  // Admin Data states
  const [adminData, setAdminData] = useState<{
    users: Array<{ id: number; username: string; role: string; approved: number; banned: number; ip: string }>;
    messages: Array<{ id: number; channel: string; sender: string; content: string; timestamp: number }>;
    logs: Array<{ id: number; action: string; username: string; details: string; timestamp: number; ip: string }>;
    bans: Array<{ username: string; ip: string; banned_by: string; banned_at: number; expires_at: number; reason: string }>;
    warns: Array<{ id: number; username: string; warned_by: string; reason: string; timestamp: number }>;
    channels: Array<{ name: string; type: string; description: string; category: string; position: number }>;
    stats: { cpu?: string; ram_pct?: number; ram_details?: string; disk_pct?: number; disk_details?: string; uptime?: string; error?: string };
  } | null>(null);
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Search Filters
  const [userQuery, setUserQuery] = useState('');
  const [msgQuery, setMsgQuery] = useState('');
  const [logQuery, setLogQuery] = useState('');
  const [banQuery, setBanQuery] = useState('');
  const [warnQuery, setWarnQuery] = useState('');

  // Form states
  const [banForm, setBanForm] = useState({ username: '', ip: '', reason: '', duration: '0' });
  const [warnForm, setWarnForm] = useState({ username: '', reason: '' });
  const [channelForm, setChannelForm] = useState({ name: '', type: 'text', description: '', category: 'Kanallar', position: '0', isEditing: false });
  const [broadcastText, setBroadcastText] = useState('');
  type AdminData = NonNullable<typeof adminData>;

  // Fetch pending users for mod tab
  useEffect(() => {
    ws.send('get_pending_users', {});
    const unsub = ws.on<{ pending_users: string[] }>('pending_users_list', (d) => {
      setPendingUsers(d.pending_users || []);
    });
    return unsub;
  }, []);

  // Fetch admin database records
  const fetchAdminData = async () => {
    const remembered = localStorage.getItem('remembered_user');
    if (!remembered) {
      setError('Kullanıcı kimlik bilgileri bulunamadı.');
      return;
    }
    const { username, password } = JSON.parse(remembered);
    
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${config.updateUrl}/api/admin/data?username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}`);
      if (!res.ok) {
        throw new Error(`Hata kodu: ${res.status}`);
      }
      const data = await res.json();
      if (data.error) {
        throw new Error(data.error);
      }
      setAdminData(data);
    } catch (err: any) {
      setError(err.message || 'Veriler yüklenirken hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeSubTab === 'admin') {
      fetchAdminData();
    }
  }, [activeSubTab]);

  const approve = (username: string) => {
    ws.send('approve_user', { username });
    setPendingUsers((prev) => prev.filter((u) => u !== username));
  };

  const reject = (username: string) => {
    if (confirm(`${username} adlı kullanıcının kaydını reddetmek istediğinize emin misiniz?`)) {
      ws.send('reject_user', { username });
      setPendingUsers((prev) => prev.filter((u) => u !== username));
    }
  };

  // Admin Actions
  const runAdminAction = async (payload: any) => {
    const remembered = localStorage.getItem('remembered_user');
    if (!remembered) return;
    const { username, password } = JSON.parse(remembered);

    try {
      const res = await fetch(`${config.updateUrl}/api/admin/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          admin_username: username,
          admin_password: password,
          ...payload
        })
      });
      const data = await res.json();
      if (data.error) {
        alert(`Hata: ${data.error}`);
      } else {
        alert(data.message || 'İşlem başarıyla tamamlandı.');
        fetchAdminData();
      }
    } catch (err: any) {
      alert(`Hata: ${err.message}`);
    }
  };

  const handleRoleChange = (targetUser: string, newRole: string) => {
    runAdminAction({
      action: 'change_role',
      target_username: targetUser,
      target_role: newRole
    });
  };

  const handleResetPassword = (targetUser: string) => {
    const newPwd = prompt(`${targetUser} kullanıcısı için yeni şifre belirleyin:`, 'admin123');
    if (newPwd === null) return;
    if (!newPwd.trim()) {
      alert('Şifre boş olamaz.');
      return;
    }
    runAdminAction({
      action: 'reset_password',
      target_username: targetUser,
      new_password: newPwd
    });
  };

  const handleDeleteUser = (targetUser: string) => {
    if (confirm(`${targetUser} kullanıcısını sistemden tamamen silmek istediğinize emin misiniz?`)) {
      runAdminAction({
        action: 'delete_user',
        target_username: targetUser
      });
    }
  };

  const handleResetAllPasswords = async () => {
    if (confirm("DİKKAT: Sistemdeki tüm kullanıcıların şifresini 'admin123' yapmak istediğinize emin misiniz?")) {
      runAdminAction({ action: 'reset_all_passwords' });
    }
  };

  // Warning & Ban Actions
  const handleWarnUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!warnForm.username || !warnForm.reason) {
      alert('Lütfen kullanıcı adı ve sebep girin.');
      return;
    }
    runAdminAction({
      action: 'warn_user',
      target_username: warnForm.username,
      reason: warnForm.reason
    });
    setWarnForm({ username: '', reason: '' });
  };

  const handleRemoveWarn = (warnId: number) => {
    if (confirm('Bu uyarıyı silmek istediğinize emin misiniz?')) {
      runAdminAction({
        action: 'remove_warn',
        warn_id: warnId
      });
    }
  };

  const handleBanUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!banForm.username) {
      alert('Lütfen en azından kullanıcı adı girin.');
      return;
    }
    runAdminAction({
      action: 'ban_user',
      target_username: banForm.username,
      target_ip: banForm.ip,
      reason: banForm.reason,
      duration_seconds: Number(banForm.duration)
    });
    setBanForm({ username: '', ip: '', reason: '', duration: '0' });
  };

  const handleUnbanUser = (targetUser: string) => {
    if (confirm(`${targetUser} kullanıcısının yasağını kaldırmak istediğinize emin misiniz?`)) {
      runAdminAction({
        action: 'unban_user',
        target_username: targetUser
      });
    }
  };

  // Channel Actions
  const handleSaveChannel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!channelForm.name) {
      alert('Kanal adı gereklidir.');
      return;
    }
    runAdminAction({
      action: channelForm.isEditing ? 'update_channel' : 'create_channel',
      name: channelForm.name,
      type: channelForm.type,
      description: channelForm.description,
      category: channelForm.category,
      position: Number(channelForm.position),
      server_id: activeServerId || 'default'
    });
    setChannelForm({ name: '', type: 'text', description: '', category: 'Kanallar', position: '0', isEditing: false });
  };

  const handleDeleteChannel = (chName: string) => {
    if (confirm(`#${chName} kanalını tamamen silmek istediğinize emin misiniz?`)) {
      runAdminAction({
        action: 'delete_channel',
        name: chName,
        server_id: activeServerId || 'default'
      });
    }
  };

  // Global Announcement
  const handleSendBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastText.trim()) return;
    
    // Broadcast message to general-sohbet via WS
    ws.send('chat_message', {
      channel: 'genel-sohbet',
      content: `[DUYURU] ${broadcastText}`
    });
    
    alert('Global duyuru başarıyla yayınlandı!');
    setBroadcastText('');
    fetchAdminData();
  };

  // Backup Download
  const handleDownloadBackup = () => {
    const remembered = localStorage.getItem('remembered_user');
    if (!remembered) return;
    const { username, password } = JSON.parse(remembered);
    
    const url = `${config.updateUrl}/api/admin/backup?username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}`;
    const a = document.createElement('a');
    a.href = url;
    a.download = 'management_backup.db';
    a.click();
  };

  // Export Messages to TXT
  const handleExportTxt = (filteredMsgs: AdminData['messages']) => {
    if (!filteredMsgs || filteredMsgs.length === 0) {
      alert('Dışa aktarılacak mesaj bulunamadı.');
      return;
    }
    let txt = `==================================================\n`;
    txt += `              LUMINA MESAJ ARŞİVİ\n`;
    txt += `         Oluşturulma: ${new Date().toLocaleString('tr-TR')}\n`;
    txt += `==================================================\n\n`;

    filteredMsgs.forEach((m) => {
      const dt = new Date(m.timestamp * 1000).toLocaleString('tr-TR');
      txt += `[${dt}] #${m.channel} | ${m.sender}: ${m.content}\n`;
    });

    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Lumina_Mesaj_Arsivi_${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const isStaff = user && ['RBG', 'Owner', 'Admin'].includes(user.role);

  // Filters logic
  const filteredUsers = adminData?.users?.filter(u => 
    u.username.toLowerCase().includes(userQuery.toLowerCase()) ||
    (u.ip && u.ip.includes(userQuery)) ||
    u.role.toLowerCase().includes(userQuery.toLowerCase())
  ) || [];

  const filteredMessages = adminData?.messages?.filter(m =>
    m.sender.toLowerCase().includes(msgQuery.toLowerCase()) ||
    m.content.toLowerCase().includes(msgQuery.toLowerCase()) ||
    m.channel.toLowerCase().includes(msgQuery.toLowerCase())
  ) || [];

  const filteredLogs = adminData?.logs?.filter(l =>
    l.username.toLowerCase().includes(logQuery.toLowerCase()) ||
    l.action.toLowerCase().includes(logQuery.toLowerCase()) ||
    l.details.toLowerCase().includes(logQuery.toLowerCase()) ||
    (l.ip && l.ip.includes(logQuery))
  ) || [];

  const filteredBans = adminData?.bans?.filter(b =>
    b.username.toLowerCase().includes(banQuery.toLowerCase()) ||
    (b.ip && b.ip.includes(banQuery)) ||
    (b.reason && b.reason.toLowerCase().includes(banQuery.toLowerCase()))
  ) || [];

  const filteredWarns = adminData?.warns?.filter(w =>
    w.username.toLowerCase().includes(warnQuery.toLowerCase()) ||
    (w.reason && w.reason.toLowerCase().includes(warnQuery.toLowerCase()))
  ) || [];

  return (
    <div className="moderation-panel" style={{ maxWidth: '100%', padding: '24px 32px' }}>
      {/* Sub-Tab Bar for Admins */}
      {isStaff && (
        <div style={{
          display: 'flex',
          gap: 12,
          marginBottom: 24,
          borderBottom: '1px solid var(--border)',
          paddingBottom: 12
        }}>
          <button
            onClick={() => setActiveSubTab('moderation')}
            style={{
              padding: '8px 16px',
              borderRadius: 8,
              border: 'none',
              background: activeSubTab === 'moderation' ? 'var(--brand)' : 'var(--bg-accent)',
              color: '#fff',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              transition: 'background 0.2s'
            }}
          >
            <Icons.Shield size={16} /> Moderasyon
          </button>
          <button
            onClick={() => setActiveSubTab('admin')}
            style={{
              padding: '8px 16px',
              borderRadius: 8,
              border: 'none',
              background: activeSubTab === 'admin' ? 'var(--brand)' : 'var(--bg-accent)',
              color: '#fff',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              transition: 'background 0.2s'
            }}
          >
            <Icons.Settings size={16} /> Admin Panel & Veri Yönetimi
          </button>
        </div>
      )}

      {activeSubTab === 'moderation' ? (
        <div className="moderation-section">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Icons.Shield size={20} /> Onay Bekleyen Kayıtlar</h3>
          <div className="moderation-list">
            {pendingUsers.map((u) => (
              <div key={u} className="moderation-row">
                <div className="moderation-user-info">
                  <div
                    className="moderation-user-avatar"
                    style={{ background: 'var(--brand)' }}
                  >
                    {u[0].toUpperCase()}
                  </div>
                  <span className="moderation-username">{u}</span>
                </div>
                <div className="moderation-actions">
                  <button className="mod-btn approve" onClick={() => approve(u)}>
                    Onayla
                  </button>
                  <button className="mod-btn reject" onClick={() => reject(u)}>
                    Reddet
                  </button>
                </div>
              </div>
            ))}
            {pendingUsers.length === 0 && (
              <div className="moderation-empty" style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>
                <span style={{ verticalAlign: 'middle', marginRight: '8px' }}><Icons.Mail size={16} /></span> Onay bekleyen yeni kayıt bulunmuyor.
              </div>
            )}
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: 24 }}>
          {/* Admin Sidebar Navigation */}
          <div style={{
            width: 240,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            flexShrink: 0
          }}>
            <button
              onClick={() => setAdminInnerTab('status')}
              style={{
                textAlign: 'left',
                padding: '10px 14px',
                borderRadius: 8,
                border: 'none',
                background: adminInnerTab === 'status' ? 'rgba(0,210,255,0.1)' : 'transparent',
                color: adminInnerTab === 'status' ? 'var(--brand)' : 'var(--text-muted)',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                fontSize: 13
              }}
            >
              <Icons.Monitor size={16} /> Sunucu Durumu
            </button>
            <button
              onClick={() => setAdminInnerTab('users')}
              style={{
                textAlign: 'left',
                padding: '10px 14px',
                borderRadius: 8,
                border: 'none',
                background: adminInnerTab === 'users' ? 'rgba(0,210,255,0.1)' : 'transparent',
                color: adminInnerTab === 'users' ? 'var(--brand)' : 'var(--text-muted)',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                fontSize: 13
              }}
            >
              <Icons.Users size={16} /> Kullanıcılar & Roller
            </button>
            <button
              onClick={() => setAdminInnerTab('bans')}
              style={{
                textAlign: 'left',
                padding: '10px 14px',
                borderRadius: 8,
                border: 'none',
                background: adminInnerTab === 'bans' ? 'rgba(0,210,255,0.1)' : 'transparent',
                color: adminInnerTab === 'bans' ? 'var(--brand)' : 'var(--text-muted)',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                fontSize: 13
              }}
            >
              <Icons.Zap size={16} /> Yasaklar & Uyarılar
            </button>
            <button
              onClick={() => setAdminInnerTab('channels')}
              style={{
                textAlign: 'left',
                padding: '10px 14px',
                borderRadius: 8,
                border: 'none',
                background: adminInnerTab === 'channels' ? 'rgba(0,210,255,0.1)' : 'transparent',
                color: adminInnerTab === 'channels' ? 'var(--brand)' : 'var(--text-muted)',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                fontSize: 13
              }}
            >
              <Icons.Hash size={16} /> Kanal Yönetimi
            </button>
            <button
              onClick={() => setAdminInnerTab('logs')}
              style={{
                textAlign: 'left',
                padding: '10px 14px',
                borderRadius: 8,
                border: 'none',
                background: adminInnerTab === 'logs' ? 'rgba(0,210,255,0.1)' : 'transparent',
                color: adminInnerTab === 'logs' ? 'var(--brand)' : 'var(--text-muted)',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                fontSize: 13
              }}
            >
              <Icons.File size={16} /> Sohbet & Sistem Logları
            </button>
          </div>

          {/* Admin Main Panel content */}
          <div style={{ flex: 1, overflowX: 'hidden' }}>
            {error && (
              <div style={{
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid var(--text-danger)',
                borderRadius: 8,
                padding: 12,
                color: 'var(--text-danger)',
                fontWeight: 600,
                marginBottom: 16
              }}>
                <span style={{ verticalAlign: 'middle', marginRight: '8px' }}><Icons.AlertTriangle size={16} /></span> {error}
              </div>
            )}

            {loading ? (
              <div style={{ textAlign: 'center', padding: 48, color: 'var(--text-muted)', fontSize: 15 }}>
                Veriler VDS'den yükleniyor...
              </div>
            ) : adminData ? (
              <>
                {/* 1. SERVER STATUS TAB */}
                {adminInnerTab === 'status' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                    <div style={{
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border)',
                      borderRadius: 12,
                      padding: 20
                    }}>
                      <h4 style={{ margin: '0 0 16px 0', fontSize: 16, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Icons.Monitor size={18} color="var(--brand)" /> Canlı Sunucu Kaynakları
                      </h4>
                      
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        {/* CPU */}
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                            <span>CPU Yükü</span>
                            <span style={{ fontWeight: 700, color: 'var(--brand)' }}>%{adminData.stats.cpu || '0'}</span>
                          </div>
                          <div style={{ height: 8, background: 'var(--bg-accent)', borderRadius: 4, overflow: 'hidden' }}>
                            <div style={{
                              height: '100%',
                              width: `${Math.min(100, parseFloat(adminData.stats.cpu || '0'))}%`,
                              background: 'var(--brand-gradient)',
                              transition: 'width 0.5s ease'
                            }} />
                          </div>
                        </div>

                        {/* RAM */}
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                            <span>RAM Bellek Kullanımı</span>
                            <span style={{ fontWeight: 700, color: 'var(--brand)' }}>{adminData.stats.ram_details} ({adminData.stats.ram_pct}%)</span>
                          </div>
                          <div style={{ height: 8, background: 'var(--bg-accent)', borderRadius: 4, overflow: 'hidden' }}>
                            <div style={{
                              height: '100%',
                              width: `${adminData.stats.ram_pct || 0}%`,
                              background: 'var(--brand-gradient)',
                              transition: 'width 0.5s ease'
                            }} />
                          </div>
                        </div>

                        {/* Disk */}
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                            <span>SSD Disk Depolama</span>
                            <span style={{ fontWeight: 700, color: 'var(--brand)' }}>{adminData.stats.disk_details} ({adminData.stats.disk_pct}%)</span>
                          </div>
                          <div style={{ height: 8, background: 'var(--bg-accent)', borderRadius: 4, overflow: 'hidden' }}>
                            <div style={{
                              height: '100%',
                              width: `${adminData.stats.disk_pct || 0}%`,
                              background: 'var(--brand-gradient)',
                              transition: 'width 0.5s ease'
                            }} />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div style={{
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border)',
                      borderRadius: 12,
                      padding: 20,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}>
                      <div>
                        <h4 style={{ margin: '0 0 4px 0', fontSize: 15, fontWeight: 700 }}>Sunucu Aktiflik Süresi (Uptime)</h4>
                        <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>{adminData.stats.uptime || 'Yüklenemedi'}</p>
                      </div>
                      <button
                        onClick={handleDownloadBackup}
                        style={{
                          background: 'var(--brand)',
                          color: '#fff',
                          border: 'none',
                          borderRadius: 8,
                          padding: '10px 18px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          fontSize: 13
                        }}
                      >
                        <Icons.Folder size={15} /> Veritabanı Yedeğini İndir (.db)
                      </button>
                    </div>
                  </div>
                )}

                {/* 2. USERS & ROLES TAB */}
                {adminInnerTab === 'users' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                    {/* Database Actions */}
                    <div style={{
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border)',
                      borderRadius: 12,
                      padding: 16,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 16
                    }}>
                      <div>
                        <h4 style={{ margin: '0 0 4px 0', fontSize: 15, fontWeight: 700 }}>Toplu Database İşlemleri</h4>
                        <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>Tüm kullanıcı hesaplarını toplu etkileyen kritik ayarlar.</p>
                      </div>
                      <button
                        onClick={handleResetAllPasswords}
                        style={{
                          background: 'var(--text-danger)',
                          color: '#fff',
                          border: 'none',
                          borderRadius: 8,
                          padding: '10px 20px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          fontSize: 13
                        }}
                      >
                        <Icons.Zap size={14} /> Tüm Şifreleri 'admin123' Yap
                      </button>
                    </div>

                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                        <h3 style={{ margin: 0, border: 'none', padding: 0, display: 'flex', alignItems: 'center', gap: '8px' }}><Icons.Users size={18} /> Kullanıcı Veritabanı ({filteredUsers.length} Kayıt)</h3>
                        <input
                          type="text"
                          placeholder="Kullanıcı veya IP ara..."
                          value={userQuery}
                          onChange={(e) => setUserQuery(e.target.value)}
                          style={{
                            background: 'var(--bg-accent)',
                            border: '1px solid var(--border)',
                            borderRadius: 8,
                            padding: '6px 12px',
                            color: '#fff',
                            fontSize: 13,
                            width: 220
                          }}
                        />
                      </div>
                      <div style={{
                        overflowX: 'auto',
                        background: 'var(--bg-secondary)',
                        border: '1px solid var(--border)',
                        borderRadius: 12
                      }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
                          <thead>
                            <tr style={{ borderBottom: '1px solid var(--border)', background: 'rgba(255,255,255,0.02)' }}>
                              <th style={{ padding: 12, fontWeight: 700 }}>ID</th>
                              <th style={{ padding: 12, fontWeight: 700 }}>Kullanıcı Adı</th>
                              <th style={{ padding: 12, fontWeight: 700 }}>Rol</th>
                              <th style={{ padding: 12, fontWeight: 700 }}>Son Giriş IP</th>
                              <th style={{ padding: 12, fontWeight: 700, textAlign: 'right' }}>İşlemler</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredUsers.map((u) => (
                              <tr key={u.id} style={{ borderBottom: '1px solid var(--border)' }}>
                                <td style={{ padding: 12, color: 'var(--text-muted)' }}>{u.id}</td>
                                <td style={{ padding: 12, fontWeight: 600 }}>{u.username}</td>
                                <td style={{ padding: 12 }}>
                                  <select
                                    value={u.role}
                                    onChange={(e) => handleRoleChange(u.username, e.target.value)}
                                    disabled={u.username === user?.username}
                                    style={{
                                      background: 'var(--bg-accent)',
                                      border: '1px solid var(--border)',
                                      color: '#fff',
                                      borderRadius: 6,
                                      padding: '4px 8px',
                                      cursor: 'pointer',
                                      fontSize: 12
                                    }}
                                  >
                                    <option value="RBG">RBG</option>
                                    <option value="Owner">Owner</option>
                                    <option value="Admin">Admin</option>
                                    <option value="Mod">Mod</option>
                                    <option value="User">User</option>
                                  </select>
                                </td>
                                <td style={{ padding: 12, fontFamily: 'monospace', color: 'var(--text-muted)' }}>
                                  {u.ip || '---'}
                                </td>
                                <td style={{ padding: 12, textAlign: 'right' }}>
                                  <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                                    <button
                                      onClick={() => handleResetPassword(u.username)}
                                      style={{
                                        background: 'rgba(0,210,255,0.15)',
                                        color: 'var(--brand)',
                                        border: 'none',
                                        borderRadius: 6,
                                        padding: '4px 10px',
                                        fontSize: 12,
                                        fontWeight: 600,
                                        cursor: 'pointer'
                                      }}
                                    >
                                      Şifre Değiştir
                                    </button>
                                    <button
                                      onClick={() => handleDeleteUser(u.username)}
                                      disabled={u.username === user?.username}
                                      style={{
                                        background: 'rgba(239,68,68,0.15)',
                                        color: 'var(--text-danger)',
                                        border: 'none',
                                        borderRadius: 6,
                                        padding: '4px 10px',
                                        fontSize: 12,
                                        fontWeight: 600,
                                        cursor: 'pointer'
                                      }}
                                    >
                                      Sil
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* 3. BANS & WARNS TAB */}
                {adminInnerTab === 'bans' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
                    
                    {/* Banning interface */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                      <form onSubmit={handleBanUser} style={{
                        background: 'var(--bg-secondary)',
                        border: '1px solid var(--border)',
                        borderRadius: 12,
                        padding: 20,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 12
                      }}>
                        <h4 style={{ margin: '0 0 8px 0', fontSize: 15, fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}><Icons.XCircle size={18} /> Yeni Yasaklama (Ban) Ekle</h4>
                        <input
                          type="text"
                          placeholder="Yasaklanacak Kullanıcı Adı"
                          value={banForm.username}
                          onChange={(e) => setBanForm({ ...banForm, username: e.target.value })}
                          style={{ background: 'var(--bg-accent)', border: '1px solid var(--border)', color: '#fff', borderRadius: 8, padding: 10, fontSize: 13 }}
                        />
                        <input
                          type="text"
                          placeholder="Yasaklanacak IP (Opsiyonel)"
                          value={banForm.ip}
                          onChange={(e) => setBanForm({ ...banForm, ip: e.target.value })}
                          style={{ background: 'var(--bg-accent)', border: '1px solid var(--border)', color: '#fff', borderRadius: 8, padding: 10, fontSize: 13 }}
                        />
                        <input
                          type="text"
                          placeholder="Yasaklanma Gerekçesi"
                          value={banForm.reason}
                          onChange={(e) => setBanForm({ ...banForm, reason: e.target.value })}
                          style={{ background: 'var(--bg-accent)', border: '1px solid var(--border)', color: '#fff', borderRadius: 8, padding: 10, fontSize: 13 }}
                        />
                        <select
                          value={banForm.duration}
                          onChange={(e) => setBanForm({ ...banForm, duration: e.target.value })}
                          style={{ background: 'var(--bg-accent)', border: '1px solid var(--border)', color: '#fff', borderRadius: 8, padding: 10, fontSize: 13, cursor: 'pointer' }}
                        >
                          <option value="0">Sınırsız (Kalıcı)</option>
                          <option value="3600">1 Saat</option>
                          <option value="86400">1 Gün</option>
                          <option value="604800">7 Gün</option>
                        </select>
                        <button type="submit" className="voice-join-btn" style={{ padding: 10, marginTop: 4 }}>Kullanıcıyı Yasakla</button>
                      </form>

                      {/* Warning interface */}
                      <form onSubmit={handleWarnUser} style={{
                        background: 'var(--bg-secondary)',
                        border: '1px solid var(--border)',
                        borderRadius: 12,
                        padding: 20,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 12
                      }}>
                        <h4 style={{ margin: '0 0 8px 0', fontSize: 15, fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}><Icons.AlertTriangle size={18} /> Yeni Uyarı (Warn) Ver</h4>
                        <input
                          type="text"
                          placeholder="Uyarılacak Kullanıcı Adı"
                          value={warnForm.username}
                          onChange={(e) => setWarnForm({ ...warnForm, username: e.target.value })}
                          style={{ background: 'var(--bg-accent)', border: '1px solid var(--border)', color: '#fff', borderRadius: 8, padding: 10, fontSize: 13 }}
                        />
                        <input
                          type="text"
                          placeholder="Uyarı Gerekçesi"
                          value={warnForm.reason}
                          onChange={(e) => setWarnForm({ ...warnForm, reason: e.target.value })}
                          style={{ background: 'var(--bg-accent)', border: '1px solid var(--border)', color: '#fff', borderRadius: 8, padding: 10, fontSize: 13 }}
                        />
                        <button type="submit" className="voice-join-btn" style={{ padding: 10, marginTop: 4, background: 'linear-gradient(135deg, #f59e0b, #d97706)', boxShadow: '0 4px 16px rgba(245,158,11,0.25)' }}>Uyarı Ver</button>
                      </form>
                    </div>

                    {/* Ban list */}
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                        <h4 style={{ margin: 0, fontSize: 15, fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}><Icons.XCircle size={18} /> Yasaklı Kullanıcı Listesi ({filteredBans.length})</h4>
                        <input
                          type="text"
                          placeholder="Yasaklı veya sebep ara..."
                          value={banQuery}
                          onChange={(e) => setBanQuery(e.target.value)}
                          style={{ background: 'var(--bg-accent)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 12px', color: '#fff', fontSize: 13, width: 220 }}
                        />
                      </div>
                      <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
                          <thead>
                            <tr style={{ borderBottom: '1px solid var(--border)', background: 'rgba(255,255,255,0.02)' }}>
                              <th style={{ padding: 12, fontWeight: 700 }}>Kullanıcı</th>
                              <th style={{ padding: 12, fontWeight: 700 }}>IP</th>
                              <th style={{ padding: 12, fontWeight: 700 }}>Yasaklayan</th>
                              <th style={{ padding: 12, fontWeight: 700 }}>Bitiş Tarihi</th>
                              <th style={{ padding: 12, fontWeight: 700 }}>Sebep</th>
                              <th style={{ padding: 12, fontWeight: 700, textAlign: 'right' }}>İşlem</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredBans.map((b) => (
                              <tr key={b.username} style={{ borderBottom: '1px solid var(--border)' }}>
                                <td style={{ padding: 12, fontWeight: 600 }}>{b.username}</td>
                                <td style={{ padding: 12, fontFamily: 'monospace' }}>{b.ip || '---'}</td>
                                <td style={{ padding: 12 }}>@{b.banned_by}</td>
                                <td style={{ padding: 12, color: 'var(--text-danger)' }}>
                                  {b.expires_at === 0 ? 'Kalıcı' : new Date(b.expires_at * 1000).toLocaleString('tr-TR')}
                                </td>
                                <td style={{ padding: 12, color: 'var(--text-muted)' }}>{b.reason}</td>
                                <td style={{ padding: 12, textAlign: 'right' }}>
                                  <button
                                    onClick={() => handleUnbanUser(b.username)}
                                    style={{ background: 'rgba(16,185,129,0.15)', color: 'var(--text-positive)', border: 'none', borderRadius: 6, padding: '4px 10px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
                                  >
                                    Kaldır
                                  </button>
                                </td>
                              </tr>
                            ))}
                            {filteredBans.length === 0 && (
                              <tr>
                                <td colSpan={6} style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)' }}>Yasaklı hesap bulunmuyor.</td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Warning List */}
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                        <h4 style={{ margin: 0, fontSize: 15, fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}><Icons.AlertTriangle size={18} /> Aktif Uyarı Kayıtları ({filteredWarns.length})</h4>
                        <input
                          type="text"
                          placeholder="Kullanıcı veya sebep ara..."
                          value={warnQuery}
                          onChange={(e) => setWarnQuery(e.target.value)}
                          style={{ background: 'var(--bg-accent)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 12px', color: '#fff', fontSize: 13, width: 220 }}
                        />
                      </div>
                      <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
                          <thead>
                            <tr style={{ borderBottom: '1px solid var(--border)', background: 'rgba(255,255,255,0.02)' }}>
                              <th style={{ padding: 12, fontWeight: 700 }}>Kullanıcı</th>
                              <th style={{ padding: 12, fontWeight: 700 }}>Uyaran Yetkili</th>
                              <th style={{ padding: 12, fontWeight: 700 }}>Tarih</th>
                              <th style={{ padding: 12, fontWeight: 700 }}>Sebep</th>
                              <th style={{ padding: 12, fontWeight: 700, textAlign: 'right' }}>İşlem</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredWarns.map((w) => (
                              <tr key={w.id} style={{ borderBottom: '1px solid var(--border)' }}>
                                <td style={{ padding: 12, fontWeight: 600 }}>{w.username}</td>
                                <td style={{ padding: 12 }}>@{w.warned_by}</td>
                                <td style={{ padding: 12 }}>{new Date(w.timestamp * 1000).toLocaleString('tr-TR')}</td>
                                <td style={{ padding: 12, color: 'var(--text-muted)' }}>{w.reason}</td>
                                <td style={{ padding: 12, textAlign: 'right' }}>
                                  <button
                                    onClick={() => handleRemoveWarn(w.id)}
                                    style={{ background: 'rgba(239,68,68,0.15)', color: 'var(--text-danger)', border: 'none', borderRadius: 6, padding: '4px 10px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
                                  >
                                    Sil
                                  </button>
                                </td>
                              </tr>
                            ))}
                            {filteredWarns.length === 0 && (
                              <tr>
                                <td colSpan={5} style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)' }}>Aktif uyarı kaydı bulunmuyor.</td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* 4. CHANNEL MANAGER TAB */}
                {adminInnerTab === 'channels' && (
                  <div style={{ display: 'flex', gap: 24 }}>
                    {/* Create/Edit Channel Form */}
                    <form onSubmit={handleSaveChannel} style={{
                      width: 280,
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border)',
                      borderRadius: 12,
                      padding: 20,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                      flexShrink: 0
                    }}>
                      <h4 style={{ margin: '0 0 8px 0', fontSize: 15, fontWeight: 700 }}>
                        {channelForm.isEditing ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}><Icons.Settings size={16} /> Kanalı Düzenle</span> : <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}><Icons.Plus size={16} /> Yeni Kanal Oluştur</span>}
                      </h4>
                      <input
                        type="text"
                        placeholder="Kanal Adı (örn: sohbet)"
                        value={channelForm.name}
                        onChange={(e) => setChannelForm({ ...channelForm, name: e.target.value.toLowerCase().replace(/\s+/g, '-') })}
                        disabled={channelForm.isEditing}
                        style={{ background: 'var(--bg-accent)', border: '1px solid var(--border)', color: '#fff', borderRadius: 8, padding: 10, fontSize: 13 }}
                      />
                      <select
                        value={channelForm.type}
                        onChange={(e) => setChannelForm({ ...channelForm, type: e.target.value })}
                        disabled={channelForm.isEditing}
                        style={{ background: 'var(--bg-accent)', border: '1px solid var(--border)', color: '#fff', borderRadius: 8, padding: 10, fontSize: 13, cursor: 'pointer' }}
                      >
                        <option value="text">Metin Kanalı (#)</option>
                        <option value="voice">Ses Kanalı</option>
                      </select>
                      <input
                        type="text"
                        placeholder="Kategori (örn: Kanallar)"
                        value={channelForm.category}
                        onChange={(e) => setChannelForm({ ...channelForm, category: e.target.value })}
                        style={{ background: 'var(--bg-accent)', border: '1px solid var(--border)', color: '#fff', borderRadius: 8, padding: 10, fontSize: 13 }}
                      />
                      <input
                        type="number"
                        placeholder="Pozisyon Sırası (örn: 0)"
                        value={channelForm.position}
                        onChange={(e) => setChannelForm({ ...channelForm, position: e.target.value })}
                        style={{ background: 'var(--bg-accent)', border: '1px solid var(--border)', color: '#fff', borderRadius: 8, padding: 10, fontSize: 13 }}
                      />
                      <input
                        type="text"
                        placeholder="Kanal Tanımı (Açıklama)"
                        value={channelForm.description}
                        onChange={(e) => setChannelForm({ ...channelForm, description: e.target.value })}
                        style={{ background: 'var(--bg-accent)', border: '1px solid var(--border)', color: '#fff', borderRadius: 8, padding: 10, fontSize: 13 }}
                      />
                      <button type="submit" className="voice-join-btn" style={{ padding: 10, marginTop: 4 }}>
                        {channelForm.isEditing ? 'Değişiklikleri Kaydet' : 'Kanalı Oluştur'}
                      </button>
                      {channelForm.isEditing && (
                        <button
                          type="button"
                          onClick={() => setChannelForm({ name: '', type: 'text', description: '', category: 'Kanallar', position: '0', isEditing: false })}
                          style={{
                            background: 'rgba(255,255,255,0.06)',
                            border: 'none',
                            color: '#fff',
                            borderRadius: 8,
                            padding: 10,
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          Vazgeç
                        </button>
                      )}
                    </form>

                    {/* Channels List */}
                    <div style={{ flex: 1 }}>
                      <h4 style={{ margin: '0 0 12px 0', fontSize: 15, fontWeight: 700 }}>Sistem Kanalları</h4>
                      <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
                          <thead>
                            <tr style={{ borderBottom: '1px solid var(--border)', background: 'rgba(255,255,255,0.02)' }}>
                              <th style={{ padding: 12, fontWeight: 700 }}>İsim</th>
                              <th style={{ padding: 12, fontWeight: 700 }}>Tip</th>
                              <th style={{ padding: 12, fontWeight: 700 }}>Kategori</th>
                              <th style={{ padding: 12, fontWeight: 700 }}>Pozisyon</th>
                              <th style={{ padding: 12, fontWeight: 700, textAlign: 'right' }}>İşlemler</th>
                            </tr>
                          </thead>
                          <tbody>
                            {adminData.channels.map((ch) => (
                              <tr key={ch.name} style={{ borderBottom: '1px solid var(--border)' }}>
                                <td style={{ padding: 12, fontWeight: 600 }}>
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>{ch.type === 'text' ? <Icons.Hash size={16} /> : <Icons.Volume2 size={16} />} {channelDisplayName(ch.name)}</span>
                                  {ch.description && (
                                    <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 400 }}>{ch.description}</div>
                                  )}
                                </td>
                                <td style={{ padding: 12, textTransform: 'uppercase', fontSize: 11, fontWeight: 700, color: 'var(--brand)' }}>{ch.type}</td>
                                <td style={{ padding: 12 }}>{ch.category}</td>
                                <td style={{ padding: 12 }}>{ch.position}</td>
                                <td style={{ padding: 12, textAlign: 'right' }}>
                                  <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                                    <button
                                      onClick={() => setChannelForm({
                                        name: ch.name,
                                        type: ch.type,
                                        description: ch.description,
                                        category: ch.category,
                                        position: String(ch.position),
                                        isEditing: true
                                      })}
                                      style={{ background: 'rgba(255,255,255,0.08)', color: '#fff', border: 'none', borderRadius: 6, padding: '4px 10px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
                                    >
                                      Düzenle
                                    </button>
                                    {ch.name !== 'genel-sohbet' && ch.name !== 'sesli-oda' && (
                                      <button
                                        onClick={() => handleDeleteChannel(ch.name)}
                                        style={{ background: 'rgba(239,68,68,0.15)', color: 'var(--text-danger)', border: 'none', borderRadius: 6, padding: '4px 10px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
                                      >
                                        Sil
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* 5. MESSAGES & SYSTEM LOGS TAB */}
                {adminInnerTab === 'logs' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
                    
                    {/* Send global pop-up notification */}
                    <form onSubmit={handleSendBroadcast} style={{
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border)',
                      borderRadius: 12,
                      padding: 20,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 16
                    }}>
                      <div style={{ flex: 1 }}>
                        <h4 style={{ margin: '0 0 4px 0', fontSize: 15, fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}><Icons.Megaphone size={18} /> Global Sistem Duyurusu Gönder</h4>
                        <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>Tüm aktif üyelerin ekranlarına anlık sesli pop-up mesajı düşer.</p>
                      </div>
                      <input
                        type="text"
                        placeholder="Duyuru metnini girin..."
                        value={broadcastText}
                        onChange={(e) => setBroadcastText(e.target.value)}
                        style={{ flex: 2, background: 'var(--bg-accent)', border: '1px solid var(--border)', color: '#fff', borderRadius: 8, padding: 10, fontSize: 13 }}
                      />
                      <button type="submit" className="voice-join-btn" style={{ padding: '10px 24px', flexShrink: 0 }}>Duyuruyu Yayınla</button>
                    </form>

                    {/* Chat Archive Section */}
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                        <h3 style={{ margin: 0, border: 'none', padding: 0, display: 'flex', alignItems: 'center', gap: '8px' }}><Icons.MessageSquare size={18} /> Sohbet Odaları Arşivi ({filteredMessages.length} Mesaj)</h3>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <input
                            type="text"
                            placeholder="Gönderen veya kelime ara..."
                            value={msgQuery}
                            onChange={(e) => setMsgQuery(e.target.value)}
                            style={{ background: 'var(--bg-accent)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 12px', color: '#fff', fontSize: 13, width: 220 }}
                          />
                          <button
                            onClick={() => handleExportTxt(filteredMessages)}
                            style={{
                              background: 'var(--brand)',
                              color: '#fff',
                              border: 'none',
                              borderRadius: 8,
                              padding: '6px 14px',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                              fontSize: 12
                            }}
                          >
                            <Icons.File size={14} /> TXT Olarak İndir
                          </button>
                        </div>
                      </div>

                      <div style={{
                        maxHeight: 250,
                        overflowY: 'auto',
                        background: 'var(--bg-secondary)',
                        border: '1px solid var(--border)',
                        borderRadius: 12,
                        padding: 12,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8
                      }}>
                        {filteredMessages.map((m) => (
                          <div key={m.id} style={{
                            padding: '8px 12px',
                            borderRadius: 8,
                            background: 'rgba(255,255,255,0.01)',
                            border: '1px solid rgba(255,255,255,0.03)',
                            fontSize: 12.5,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4
                          }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: 11 }}>
                              <span>
                                <strong style={{ color: 'var(--brand)' }}>#{m.channel}</strong> | <strong style={{ color: 'var(--text-normal)' }}>@{m.sender}</strong>
                              </span>
                              <span>{new Date(m.timestamp * 1000).toLocaleString('tr-TR')}</span>
                            </div>
                            <div style={{ color: 'var(--text-normal)', wordBreak: 'break-word' }}>{m.content}</div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* System Logs Section */}
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                        <h3 style={{ margin: 0, border: 'none', padding: 0, display: 'flex', alignItems: 'center', gap: '8px' }}><Icons.File size={18} /> VDS Sistem Logları ({filteredLogs.length} Log)</h3>
                        <input
                          type="text"
                          placeholder="Log veya IP ara..."
                          value={logQuery}
                          onChange={(e) => setLogQuery(e.target.value)}
                          style={{ background: 'var(--bg-accent)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 12px', color: '#fff', fontSize: 13, width: 220 }}
                        />
                      </div>
                      <div style={{
                        maxHeight: 250,
                        overflowY: 'auto',
                        background: 'var(--bg-secondary)',
                        border: '1px solid var(--border)',
                        borderRadius: 12,
                        padding: 12,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6
                      }}>
                        {filteredLogs.map((l) => (
                          <div key={l.id} style={{
                            padding: 8,
                            borderRadius: 6,
                            background: 'rgba(255,255,255,0.01)',
                            fontSize: 12,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 12
                          }}>
                            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                              <span style={{
                                background: 'rgba(0,210,255,0.1)',
                                color: 'var(--brand)',
                                padding: '2px 6px',
                                borderRadius: 4,
                                fontSize: 10,
                                fontWeight: 700,
                                textTransform: 'uppercase'
                              }}>
                                {l.action}
                              </span>
                              <strong style={{ color: 'var(--text-normal)' }}>@{l.username}</strong>:
                              <span style={{ color: 'var(--text-muted)' }}>{l.details}</span>
                            </div>
                            <div style={{ display: 'flex', gap: 12, color: 'var(--text-faint)', fontSize: 11 }}>
                              <span style={{ fontFamily: 'monospace' }}>IP: {l.ip || '---'}</span>
                              <span>{new Date(l.timestamp * 1000).toLocaleString('tr-TR')}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
                Veri yüklenemedi.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
