// Meilleurs scores enregistrés localement
const KEY = 'robostrike.scores.v1';
const NAME_KEY = 'robostrike.lastname';

const DEFAULT_SCORES = [
  { name: 'ROB', score: 60000 }, { name: 'CPU', score: 45000 }, { name: 'MEC', score: 35000 },
  { name: 'BOT', score: 25000 }, { name: 'ZAP', score: 18000 }, { name: 'ION', score: 12000 },
  { name: 'GIG', score: 8000 }, { name: 'BIT', score: 5000 }, { name: 'RAM', score: 3000 }, { name: 'ACE', score: 1000 },
];

/** Tableau des records d'un niveau (le niveau 1 garde la clé d'origine) */
export class Scores {
  constructor(levelId = 'level1') {
    this.key = levelId === 'level1' ? KEY : 'robostrike.scores.' + levelId;
    this.list = DEFAULT_SCORES.map((s) => ({ ...s }));
    try { const raw = localStorage.getItem(this.key); if (raw) { const l = JSON.parse(raw); if (Array.isArray(l) && l.length) this.list = l; } } catch (e) { /* ignore */ }
    this.sort();
  }
  sort() { this.list.sort((a, b) => b.score - a.score); this.list = this.list.slice(0, 10); }
  get best() { return this.list[0] ? this.list[0].score : 0; }
  qualifies(score) { return score > 0 && (this.list.length < 10 || score > this.list[this.list.length - 1].score); }
  add(entry) {
    const e = { ...entry, date: new Date().toISOString().slice(0, 10) };
    this.list.push(e); this.sort();
    try { localStorage.setItem(this.key, JSON.stringify(this.list)); localStorage.setItem(NAME_KEY, entry.name); } catch (err) { /* ignore */ }
    return this.list.indexOf(e);
  }
  lastName() { try { return localStorage.getItem(NAME_KEY) || 'AAA'; } catch (e) { return 'AAA'; } }
  render(table, highlight = -1) {
    table.innerHTML = '';
    this.list.forEach((s, i) => {
      const tr = document.createElement('tr'); if (i === highlight) tr.className = 'me';
      const extra = s.acc != null ? `${s.acc}%` : '';
      for (const [cls, txt] of [['rank', `${i + 1}.`], ['', String(s.name).slice(0, 3)], ['', String(s.score).padStart(7, '0')], ['', extra]]) {
        const td = document.createElement('td'); if (cls) td.className = cls; td.textContent = txt; tr.appendChild(td);
      }
      table.appendChild(tr);
    });
  }
}
