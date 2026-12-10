import { Avatar, roleColor } from './Avatar';
import { useStore } from '../store';
import type { User } from '../types';

interface MembersPanelProps {
  members: User[];
  onMemberContextMenu: (e: React.MouseEvent, member: User) => void;
}

export function MembersPanel({ members, onMemberContextMenu }: MembersPanelProps) {
  const setProfileTarget = useStore((s) => s.setProfileTarget);
  return (
    <div className="members-panel">
      <div className="members-section-label">Çevrimiçi — {members.length}</div>
      {members.map((m) => (
        <div 
          key={m.username} 
          className="member-item" 
          onClick={() => setProfileTarget(m.username)} 
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onMemberContextMenu(e, m);
          }}
        >
          <Avatar username={m.username} role={m.role} size={32} />
          <div className="member-meta">
            <span className="member-name" style={{ color: roleColor(m.role) }}>
              {m.username}
            </span>
            {m.customStatus && (
              <span className="member-status" title={m.customStatus}>
                {m.customStatus}
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
