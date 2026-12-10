import { useState, useEffect } from 'react';
import ws from '../ws';
import { useStore } from '../store';
import { Icons } from './Icons';

interface RoleSettingsModalProps {
  onClose: () => void;
  server_id: string;
}

const PERMISSION_DEFS = [
  { flag: 1 << 0, name: 'Kanal Yönetimi' },
  { flag: 1 << 1, name: 'Rol Yönetimi' },
  { flag: 1 << 2, name: 'İzin Yönetimi' },
  { flag: 1 << 3, name: 'Mesaj Gönderme' },
  { flag: 1 << 4, name: 'Dosya Gönderme' },
  { flag: 1 << 5, name: 'Kanal Okuma' },
  { flag: 1 << 6, name: 'Kullanıcı Banlama' },
  { flag: 1 << 7, name: 'Kullanıcı Susturma' },
  { flag: 1 << 8, name: 'Sesli Bağlanma' },
  { flag: 1 << 9, name: 'Sesli Konuşma' },
];

export function RoleSettingsModal({ onClose, server_id }: RoleSettingsModalProps) {
  const [roles, setRoles] = useState<any[]>([]);
  const [editingRole, setEditingRole] = useState<any | null>(null);
  const [roleName, setRoleName] = useState('');
  const [roleColor, setRoleColor] = useState('#99aab5');
  const [permissions, setPermissions] = useState(0);

  useEffect(() => {
    ws.send('get_roles', { server_id });
    const unsub = ws.on<any>('roles', (d) => {
      if (d.roles) setRoles(d.roles);
    });
    return () => unsub();
  }, [server_id]);

  useEffect(() => {
    if (editingRole) {
      setRoleName(editingRole.name);
      setRoleColor(editingRole.color);
      setPermissions(editingRole.permissions || 0);
    } else {
      setRoleName('');
      setRoleColor('#99aab5');
      setPermissions(0);
    }
  }, [editingRole]);

  const togglePermission = (flag: number) => {
    setPermissions(p => (p & flag) === flag ? p & ~flag : p | flag);
  };

  const handleSave = () => {
    if (editingRole) {
      ws.send('update_role', {
        role_id: editingRole.id,
        name: roleName,
        color: roleColor,
        position: editingRole.position,
        permissions,
      });
    } else {
      ws.send('create_role', {
        server_id,
        name: roleName,
        color: roleColor,
        position: 1,
        permissions,
      });
    }
    setEditingRole(null);
  };

  const handleDelete = (roleId: string) => {
    ws.send('delete_role', { role_id: roleId });
  };

  return (
    <div className="modal-overlay" style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000
    }}>
      <div style={{
        background: 'var(--bg-primary)', width: 550, borderRadius: 8, padding: 24,
        boxShadow: '0 8px 24px rgba(0,0,0,0.4)', border: '1px solid var(--border)', maxHeight: '90vh', display: 'flex', flexDirection: 'column'
      }}>
        <h2 style={{ marginTop: 0, marginBottom: 20 }}>Rol Yönetimi</h2>

        {/* Role List */}
        <div style={{ marginBottom: 20, maxHeight: 200, overflowY: 'auto' }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 8 }}>MEVCUT ROLLER</div>
          {roles.map(r => (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 8px', background: 'var(--bg-secondary)', borderRadius: 4, marginBottom: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ width: 12, height: 12, borderRadius: '50%', background: r.color }} />
                <span>{r.name}</span>
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                <button onClick={() => setEditingRole(r)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 4 }} title="Düzenle">
                  <Icons.Settings size={14} />
                </button>
                <button onClick={() => handleDelete(r.id)} style={{ background: 'none', border: 'none', color: '#ff4757', cursor: 'pointer', padding: 4 }} title="Sil">
                  <Icons.Trash size={14} />
                </button>
              </div>
            </div>
          ))}
          <button onClick={() => setEditingRole(null)} style={{ marginTop: 8, background: 'none', border: '1px dashed var(--border)', color: 'var(--brand)', cursor: 'pointer', padding: '8px', width: '100%', borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <Icons.Plus size={14} /> Yeni Rol
          </button>
        </div>

        {editingRole !== undefined && (
          <>
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', marginBottom: 6, fontWeight: 'bold' }}>Rol Adı</label>
              <input type="text" value={roleName} onChange={e => setRoleName(e.target.value)}
                style={{ width: '100%', padding: '10px', borderRadius: 4, border: '1px solid var(--border)', background: 'var(--bg-secondary)', color: 'var(--text-normal)' }}
              />
            </div>
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', marginBottom: 6, fontWeight: 'bold' }}>Renk</label>
              <input type="color" value={roleColor} onChange={e => setRoleColor(e.target.value)}
                style={{ width: '100%', height: 36, padding: 0, border: 'none', background: 'none', cursor: 'pointer' }}
              />
            </div>
            <div style={{ marginBottom: 20 }}>
              <label style={{ display: 'block', marginBottom: 6, fontWeight: 'bold' }}>İzinler</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 200, overflowY: 'auto' }}>
                {PERMISSION_DEFS.map(p => (
                  <div key={p.flag} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 8px', background: 'var(--bg-secondary)', borderRadius: 4 }}>
                    <span>{p.name}</span>
                    <input type="checkbox" checked={(permissions & p.flag) === p.flag} onChange={() => togglePermission(p.flag)}
                      style={{ width: 18, height: 18, cursor: 'pointer' }}
                    />
                  </div>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button onClick={handleSave} style={{ padding: '10px 16px', background: 'var(--brand)', border: 'none', color: '#fff', borderRadius: 4, cursor: 'pointer', fontWeight: 'bold' }}>
                {editingRole ? 'Güncelle' : 'Oluştur'}
              </button>
            </div>
          </>
        )}

        <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={{ padding: '10px 16px', background: 'transparent', border: 'none', color: 'var(--text-normal)', cursor: 'pointer' }}>Kapat</button>
        </div>
      </div>
    </div>
  );
}
