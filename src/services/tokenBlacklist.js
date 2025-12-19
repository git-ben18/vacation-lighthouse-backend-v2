// In-memory blacklist. Good for dev / single instance.
// For production, replace with Redis or DB (key TTL = token exp).
export class TokenBlacklist {
  constructor(enabled) {
    this.enabled = enabled;
    this.map = new Map(); // token -> expEpochSeconds
  }

  add(token, expEpochSeconds) {
    if (!this.enabled) return;
    this.map.set(token, expEpochSeconds);
  }

  has(token) {
    if (!this.enabled) return false;
    const exp = this.map.get(token);
    if (!exp) return false;

    const now = Math.floor(Date.now() / 1000);
    if (now >= exp) {
      this.map.delete(token);
      return false;
    }
    return true;
  }
}
