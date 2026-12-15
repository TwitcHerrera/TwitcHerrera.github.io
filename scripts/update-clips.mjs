// Descarga los clips más recientes de Twitch y los guarda en clips.json.
// Lo ejecuta GitHub automáticamente (ver .github/workflows/update-clips.yml).
import { writeFileSync } from 'node:fs';

const LOGIN = 'herrera92__';   // tu usuario de Twitch
const COUNT = 3;               // cuántos clips mostrar
const DAYS  = 365;              // busca clips de los últimos X días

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

const since = new Date(Date.now() - DAYS * 864e5).toISOString();
const res = await json(
  `https://api.twitch.tv/helix/clips?broadcaster_id=${users.data[0].id}&first=100&started_at=${since}`,
  { headers }
);

const clips = (res.data ?? [])
  .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  .slice(0, COUNT)
  .map(c => ({ title: c.title, url: c.url }));

if (!clips.length) {
  console.log('No hay clips recientes: dejo clips.json como estaba.');
} else {
  writeFileSync('clips.json', JSON.stringify(clips, null, 2) + '\n');
  console.log(`Guardados ${clips.length} clips.`);
}
