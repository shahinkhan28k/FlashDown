export interface ErrorLogEntry {
  id: string;
  timestamp: string;
  route: string;
  code: string;
  message: string;
}

class TelemetryService {
  private startedAt = Date.now();
  private totalInspections = 0;
  private totalStreams = 0;
  private totalBytesServed = 0;
  private platformCounts: Record<string, number> = {};
  private errorLogs: ErrorLogEntry[] = [];
  private activeClientSessions = new Map<string, number>();

  recordSession(clientId: string): void {
    const now = Date.now();
    this.activeClientSessions.set(clientId, now);
    for (const [id, ts] of this.activeClientSessions.entries()) {
      if (now - ts > 15 * 60 * 1000) {
        this.activeClientSessions.delete(id);
      }
    }
  }

  recordInspection(platform: string): void {
    this.totalInspections += 1;
    this.platformCounts[platform] = (this.platformCounts[platform] || 0) + 1;
  }

  recordStream(bytes = 0): void {
    this.totalStreams += 1;
    this.totalBytesServed += bytes;
  }

  recordError(route: string, code: string, message: string): void {
    const entry: ErrorLogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      route,
      code,
      message: message.slice(0, 300),
    };
    this.errorLogs.unshift(entry);
    if (this.errorLogs.length > 50) {
      this.errorLogs.length = 50;
    }
    console.error(JSON.stringify({ level: 'error', ...entry }));
  }

  getSnapshot() {
    return {
      uptimeSeconds: Math.floor((Date.now() - this.startedAt) / 1000),
      activeSessions: this.activeClientSessions.size,
      totalInspections: this.totalInspections,
      totalStreams: this.totalStreams,
      totalBytesServed: this.totalBytesServed,
      platformBreakdown: { ...this.platformCounts },
      recentErrors: [...this.errorLogs],
    };
  }
}

export const telemetryService = new TelemetryService();
