import { History } from 'lucide-react';
import type { AuditLogEntry } from '../../types/tournament';

interface AuditLogPanelProps {
  logs: AuditLogEntry[];
}

function formatTimestamp(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toLocaleString();
  }
  return 'Synced';
}

export function AuditLogPanel({ logs }: AuditLogPanelProps) {
  return (
    <div className="rounded-xl border border-neutral-800 bg-neutral-900/80 overflow-hidden">
      <div className="px-4 py-3 border-b border-neutral-800 flex items-center gap-2">
        <History className="w-4 h-4 text-pink-400" aria-hidden="true" />
        <h2 className="text-sm font-bold text-white">Admin Audit Log</h2>
      </div>

      {logs.length === 0 ? (
        <div className="p-8 text-center text-sm text-neutral-400">
          No audit actions recorded yet.
        </div>
      ) : (
        <div className="divide-y divide-neutral-800/80">
          {logs.map((log) => (
            <div key={log.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-pink-400">{log.action}</span>
                  <span className="text-neutral-500">·</span>
                  <span className="text-neutral-300 font-medium">{log.actorEmail}</span>
                </div>
                <p className="text-neutral-400">{log.details}</p>
              </div>
              <div className="font-tabular text-neutral-500 shrink-0">
                {formatTimestamp(log.createdAt)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
