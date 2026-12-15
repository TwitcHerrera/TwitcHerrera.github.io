// Descarga los clips más recientes de Twitch y los guarda en clips.json.
// Lo ejecuta GitHub automáticamente (ver .github/workflows/update-clips.yml).
import { writeFileSync } from 'node:fs';

const LOGIN = 'herrera92__';       // tu usuario de Twitch
const COUNT = 3;                   // cuántos clips mostrar
const WINDOWS = [7, 30, 90, 365];  // busca en los últimos X días, ampliando hasta encontrar COUNT clips

const id = process.env.TWITCH_CLIENT_ID;
const secret = process.env.TWITCH_CLIENT_SECRET;
if (!id || !secret) throw new Error('Faltan TWITCH_CLIENT_ID o TWITCH_CLIENT_SECRET');

async function json(url, opts) {
  const r = await fetch(url, opts);
  if (!r.ok) throw new Error(`${r.status} en ${url}: ${await r.text()}`);
  return r.json();
}

const { access_token } = await json('https://id.twitch.tv/oauth2/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ client_id: id, client_secret: secret, grant_type: 'client_credentials' }),
});
const headers = { 'Client-Id': id, Authorization: `Bearer ${access_token}` };

const users = await json(`https://api.twitch.tv/helix/users?login=${LOGIN}`, { headers });
if (!users.data?.length) throw new Error(`No encuentro el usuario ${LOGIN}`);
const broadcaster = users.data[0].id;

// Todos los clips entre hace "days" días y ahora (con ended_at, que si no Twitch solo mira 1 semana),
// pasando por todas las páginas de resultados.
async function clipsDesde(days) {
  const now = Date.now();
  const started = new Date(now - days * 864e5).toISOString();
  const ended = new Date(now).toISOString();
  const todos = [];
  let cursor = '';
  for (let pagina = 0; pagina < 20; pagina++) {
    const url = `https://api.twitch.tv/helix/clips?broadcaster_id=${broadcaster}&first=100`
      + `&started_at=${started}&ended_at=${ended}` + (cursor ? `&after=${cursor}` : '');
    const res = await json(url, { headers });
    todos.push(...(res.data ?? []));
    cursor = res.pagination?.cursor;
    if (!cursor) break;
  }
  return todos;
}

let clips = [];
for (const dias of WINDOWS) {
  clips = await clipsDesde(dias);
  if (clips.length >= COUNT) break;
}

clips = clips
  .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  .slice(0, COUNT)
  .map(c => ({ title: c.title, url: c.url }));

if (!clips.length) {
  console.log('No hay clips recientes: dejo clips.json como estaba.');
} else {
  writeFileSync('clips.json', JSON.stringify(clips, null, 2) + '\n');
  console.log(`Guardados ${clips.length} clips.`);
}
