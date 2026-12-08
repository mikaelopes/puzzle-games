// Builds the Sete Letras word data from github.com/fserb/pt-br (MIT): the lexicon (entries from several Portuguese
// dictionaries), every verb conjugation, and the corpus frequency list (ICF, lower = more common).
//
//   node tools/build-words.mjs <dir with lexico, conjugações, icf, listas/paises, listas/estados-br>
//
// Writes:
//   js/letters-words.js  common words of 8+ letters (Sete Letras answers, next to Palavra Oculta's 4-7 letter list)
//   js/letters-ok.js     every dictionary word Sete Letras can ever accept (4+ letters, at most 7 different letters),
//                       front-coded; loaded only when the game opens. Valid words outside the answers earn extra points.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const src = process.argv[2];
if (!src) { console.error('usage: node tools/build-words.mjs <pt-br dir>'); process.exit(1); }
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const read = f => fs.readFileSync(path.join(src, f), 'utf8').split('\n').map(s => s.trim()).filter(Boolean);
const ctx = { CDL: {} }; vm.runInNewContext(fs.readFileSync(path.join(root, 'js/filter.js'), 'utf8'), ctx);
const { blocked, offensive, norm } = ctx.CDL.words;

const lex = read('lexico'), conj = read('conjugações');
const icf = new Map(read('icf').map(l => { const [w, v] = l.split(','); return [w, +v]; }));
const places = new Set([...read('listas/paises'), ...read('listas/estados-br')].filter(p => !p.includes(' ')).map(norm));

// lexicon entries are lemmas: add the plural and feminine forms. Plain "vowel + s" plurals are always right; the other
// rules guess, so their result must also appear in the corpus.
const forms = new Set([...lex, ...conj]);
for (const w of lex) {
  if (/[aeiouáéíóúâêô]$/.test(w)) forms.add(w + 's');
  const guess = [];
  if (/[rz]$/.test(w)) guess.push(w + 'es');
  if (/m$/.test(w)) guess.push(w.slice(0, -1) + 'ns');
  if (/o$/.test(w)) guess.push(w.slice(0, -1) + 'a', w.slice(0, -1) + 'as');
  if (/ão$/.test(w)) guess.push(w.slice(0, -2) + 'ões', w.slice(0, -2) + 'ães');
  if (/al$/.test(w)) guess.push(w.slice(0, -1) + 'is');
  if (/el$/.test(w)) guess.push(w.slice(0, -2) + 'éis', w.slice(0, -2) + 'eis');
  if (/ol$/.test(w)) guess.push(w.slice(0, -2) + 'óis');
  if (/ul$/.test(w)) guess.push(w.slice(0, -1) + 'is');
  if (/il$/.test(w)) guess.push(w.slice(0, -1) + 's', w.slice(0, -2) + 'eis');
  for (const g of guess) if (icf.has(g)) forms.add(g);
}
const spelled = new Map(); // unaccented -> most common accented spelling
for (const w of forms) {
  const n = norm(w);
  if (!/^[a-z]{4,}$/.test(n) || new Set(n).size > 7) continue;
  const old = spelled.get(n);
  if (!old || (icf.get(w) ?? 99) < (icf.get(old) ?? 99)) spelled.set(n, w);
}

// every acceptable word, offensive ones aside
const ok = [...spelled.keys()].filter(w => !offensive(w)).sort();
let fc = '', prev = '';
for (const w of ok) { let k = 0; while (k < 25 && k < prev.length && prev[k] === w[k]) k++; fc += String.fromCharCode(65 + k) + w.slice(k); prev = w; }
fs.writeFileSync(path.join(root, 'js/letters-ok.js'), `// Sete Letras: every dictionary word the game accepts (built by tools/build-words.mjs from github.com/fserb/pt-br, MIT).
// Front-coded: an uppercase letter starts each word and says how many letters it shares with the word before (A = 0).
window.LETRAS_OK = ${JSON.stringify(fc)};
`);

// common long words: frequent in the corpus, a dictionary entry or a regular form of one, no names, nothing sensitive
const LONG_ICF = 11.5;
// reviewed by hand: people's names and cities, English words, European Portuguese spellings, slang
const NOT_ANSWERS = new Set(`alexandre bernardo carolina catarina conceicao gabriela patricia medeiros monteiro ferreira silveira
  santiago sebastiao campinas londrina parnaiba brasilia bluetooth designer download feedback hardware newsletter notebook
  shopping standard workshop contacto controlo director desporto ficheiro seleccao concelho nomeadamente transando`.split(/\s+/));
const long = [...spelled].filter(([n, w]) => n.length >= 8 && (icf.get(w) ?? 99) <= LONG_ICF && !blocked(n) && !places.has(n) && !NOT_ANSWERS.has(n)).sort(([a], [b]) => a.localeCompare(b));
const acc = long.filter(([n, w]) => n !== w).map(([, w]) => w);
fs.writeFileSync(path.join(root, 'js/letters-words.js'), `// Sete Letras: common words of 8+ letters (built by tools/build-words.mjs from github.com/fserb/pt-br, MIT)
window.LETRAS_WORDS = {
  long: ${JSON.stringify(long.map(([n]) => n).join(' '))},
  acc: ${JSON.stringify(acc.join(' '))}
};
`);
console.log(`letters-ok: ${ok.length} words, ${fc.length} chars · letters-words: ${long.length} long words`);
