// Chooses how good the picture may be when the player leaves it to us. It only does the thinking: it is told the time and the
// frame rate, and answers with what to try. A slow picture alone proves nothing, because a browser that saves power also draws
// thirty a second. So it first draws fewer pixels for a moment; only if that helps does it try a cheaper grade, and only if that
// helps is the grade kept. A grade that was lowered is tried again later, so nobody is left with a poor picture for ever.
export const LADDER = ['low', 'medium', 'high'];
const SLOW = 42, BETTER = 1.15, MIN = 60000, DAY = 86400000;
export class Pace {
  constructor(grade = 'high', at = 0, now = Date.now()) { this.g = Math.max(0, LADDER.indexOf(grade)); this.mode = 'watch'; this.settle = 5000; this.slow = this.good = 0; this.sure = this.tried = -Infinity; if (this.g < 2 && now - at > 3 * DAY) { this.g++; this.mode = 'climb'; this.settle = 9000; } this.grade = LADDER[this.g]; }
  // The new grade is on screen from this moment.
  worn(t) { this.settle = t + 4000; }
  go(mode, say) { this.mode = mode; this.slow = this.good = 0; if (say.grade !== undefined) { this.g = say.grade; say.grade = this.grade = LADDER[this.g]; this.settle = Infinity; } if (say.keep !== undefined) say.keep = this.grade; return say; }
  tick(t, fps, on = true) {
    if (!on) { this.slow = this.good = 0; return this.mode === 'probe' ? this.go('watch', { trim: 1 }) : null; } if (t < this.settle) return null;
    if (this.mode === 'probe') { if (fps < this.was * BETTER) { this.sure = t; return this.go('watch', { trim: 1 }); } return this.go('trial', { trim: 1, grade: this.g - 1 }); }
    if (this.mode === 'trial') { if (fps < this.was * BETTER) { this.sure = t; return this.go('watch', { grade: this.g + 1 }); } return this.go('watch', { keep: 1 }); }
    if (this.mode === 'climb') { this.tried = t; return fps < 50 ? this.go('back', { grade: this.g - 1 }) : this.go('watch', { keep: 1 }); }
    if (this.mode === 'back') return this.go('watch', { keep: 1 });
    if (fps < SLOW) { this.good = 0; if (!this.g || t - this.sure < 10 * MIN) return null; this.slow ||= t; if (t - this.slow < 3000) return null; this.was = fps; this.settle = t + 1700; return this.go('probe', { trim: .6 }); }
    this.slow = 0; if (fps < 55 || this.g > 1 || t - this.tried < 20 * MIN) { this.good = 0; return null; } this.good ||= t; return t - this.good > 4 * MIN ? this.go('climb', { grade: this.g + 1 }) : null;
  }
}
