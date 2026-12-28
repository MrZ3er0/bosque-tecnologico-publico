// Los datos: los mismos que usa la aplicación, con el mismo cifrado y la misma forma de juntar cambios.
const API = 'https://api.github.com/repos/', DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'], MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const ROLES = { admin: 'Administrador', actividades: 'Moderador de actividades', abajo: 'Moderador del patio', trabajador: 'Trabajador' };

// ---------- La hora de Cuba, la misma para todos. En noviembre de 2026 Cuba no atrasó el reloj, pero muchos teléfonos sí: ni su zona ni su reloj valen sin corregir.
let desfase = 0; /** Lo que marca el reloj de Cuba en un momento guardado, para leerlo con getHours y demás. */
const real = () => Date.now() + desfase, enCuba = (ms = real()) => { let m = -240; if (ms < Date.UTC(2026, 10, 1, 4) || ms > Date.UTC(2027, 2, 14, 6)) try { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Havana', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(ms)).map(x => [x.type, +x.value])); m = Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - ms) / 6e4); } catch { } const u = new Date(ms + m * 6e4); return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate(), u.getUTCHours(), u.getUTCMinutes(), u.getUTCSeconds()); };
/** Mira la hora del servidor de esta página. Sin internet queda la última que se supo. */
let miraHora = 0; const ponHora = async () => { if (miraHora && Math.abs(Date.now() - miraHora) < 6e5) return; try { const r = await fetch('app.webmanifest?hora=' + Date.now(), { method: 'HEAD', cache: 'no-store' }), f = Date.parse(r.headers.get('date')); if (!r.ok || !f) return; miraHora = Date.now(); desfase = Math.abs(f - Date.now()) < 3000 ? 0 : f - Date.now(); S.des = desfase; } catch { } };

// ---------- Fechas. Van como texto «2026-12-28», y las cuentas se hacen al mediodía para que el cambio de hora no mueva el día.
const dos = n => String(n).padStart(2, '0'), aTexto = d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`, aFecha = t => { const [a, m, d] = t.split('-').map(Number); return new Date(a, m - 1, d, 12); };
const hoy = () => aTexto(enCuba()), mas = (t, n) => { const d = aFecha(t); d.setDate(d.getDate() + n); return aTexto(d); }, diaSem = t => (aFecha(t).getDay() + 6) % 7, lunesDe = t => mas(t, -diaSem(t)), sabadoDe = t => mas(t, (5 - diaSem(t) + 7) % 7);
const may = s => s.charAt(0).toUpperCase() + s.slice(1), larga = t => `${DIAS[diaSem(t)]} ${+t.slice(8)} de ${MESES[+t.slice(5, 7) - 1]}`, cerca = t => t === hoy() ? 'Hoy' : t === mas(hoy(), 1) ? 'Mañana' : may(larga(t));
const min = h => { const [a, b] = h.split(':').map(Number); return a * 60 + (b || 0); }, hora = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? ':' + dos(m) : ''} ${h < 12 ? 'am' : 'pm'}`; }, rango = (i, f) => `${hora(i)} a ${hora(f)}`;
const horaDicha = t => t === '12:00' ? '12 del día' : t === '00:00' || t === '24:00' ? '12 de la noche' : hora(t), lista = l => l.length < 2 ? l[0] || '' : l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1];
const pesos = n => (n < 0 ? '−' : '') + '$' + String(Math.abs(n)).replace(/\B(?=(\d{3})+$)/g, '.'), llano = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

// ---------- Cifrado
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }, b64u = u => b64(u).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const de64 = t => { const s = atob(t.replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '')), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
const enBytes = t => new TextEncoder().encode(t), enTexto = u => new TextDecoder().decode(u);
const llave = k => crypto.subtle.importKey('raw', de64(k), 'AES-GCM', false, ['encrypt', 'decrypt']);
const cierra = async (k, t) => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await llave(k), enBytes(t))), u = new Uint8Array(12 + c.length); u.set(iv); u.set(c, 12); return JSON.stringify({ c: b64u(u) }); };
const abre = async (k, sobre) => { const u = de64(JSON.parse(sobre).c); return enTexto(new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, await llave(k), u.subarray(12)))); };
const huella = async (pin, sal) => b64u(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-1', salt: de64(sal), iterations: 60000 }, await crypto.subtle.importKey('raw', enBytes(pin), 'PBKDF2', false, ['deriveBits']), 256)));
/** La clave de los mensajes, sacada de la de cada quien, como Cifra.buzon en la aplicación. */
const buzon = async k => b64u(new Uint8Array(await crypto.subtle.digest('SHA-256', enBytes('buzon ' + k))));
const leeCodigo = t => { try { const m = /BT(A?)1\.([A-Za-z0-9_-]+)/.exec(t); if (!m) return null; const j = JSON.parse(enTexto(de64(m[2]))); return j.r && j.t && j.u && j.k ? { r: j.r, t: j.t, u: j.u, k: j.k, a: !!m[1] } : null; } catch { return null; } };

// ---------- Lo guardado en este navegador
const vacio = () => ({ con: null, dentro: false, invitado: false, comun: {}, pend: [], etag: '', sha: '', mio: null, etagMio: '', alDia: 0, uso: 0 });
let S = { ...vacio(), aj: { modo: 0, letra: 1, hora: 1 }, red: '', privados: {} };
const guarda = () => { try { const { red, privados, ...x } = S; localStorage.setItem('bosque', JSON.stringify(x)); } catch { S.red = 'Este navegador no deja guardar datos. Quita el modo privado.'; } };
const carga = () => { try { const j = JSON.parse(localStorage.getItem('bosque') || '{}'); Object.assign(S, j, { aj: { ...S.aj, ...j.aj } }); desfase = +j.des || 0; } catch { } };
const olvida = () => { S = { ...S, ...vacio(), privados: {}, red: '' }; guarda(); };

// ---------- Piezas
const una = k => { const x = S.comun[k]; return x && !x._x ? x : null; }, de = tipo => Object.entries(S.comun).filter(([k, v]) => k.startsWith(tipo + ':') && !v._x).map(([k, v]) => [k.slice(tipo.length + 1), v]);
const junta = (mio, otro) => { const r = { ...otro }; Object.entries(mio).forEach(([k, v]) => { if (!r[k] || v._t > (r[k]._t || 0)) r[k] = v; }); return r; };
const nuevoId = () => Date.now().toString(36) + b64u(crypto.getRandomValues(new Uint8Array(3))).toLowerCase().replace(/[^a-z0-9]/g, '');
/** Cambia piezas. Sin valor, se borran. */
const cambia = o => { const antes = {}; Object.entries(o).forEach(([k, v]) => { antes[k] = una(k); const t = Math.max(real(), Object.values(S.comun).reduce((m, x) => Math.max(m, x._t || 0), 0) + 1); S.comun = { ...S.comun, [k]: { ...(v || { _x: true }), _t: t, _b: S.con.u } }; if (!S.pend.includes(k)) S.pend.push(k); }); guarda(); pronto(); return antes; };
const limpia = v => { if (!v) return null; const { _t, _b, ...x } = v; return x; };
/** Una nota que solo puede abrir la administración. La primera vez que se entra y la versión, solo el administrador. */
const manda = async (tipo, clave, v) => { const k = `${S.con.u}/${tipo}/${clave}`; const x = v ? { c: await cierra(S.mio?.b && !['abre', 'ver'].includes(tipo) ? await buzon(S.con.k) : S.con.k, JSON.stringify(v)) } : null; if (v) S.privados[k] = v; else delete S.privados[k]; return cambia({ ['de:' + k]: x }); };
/** Abre lo mío que viene cifrado: lo que mandé y lo que me pidieron cubrir. */
const abreLoMio = async () => { if (!S.con) return; const r = {}, y = S.con.u, kb = await buzon(S.con.k), abreMio = c => abre(kb, c).catch(() => abre(S.con.k, c)); const nom = una('nomina:' + y); if (nom && S.mio) try { const x = JSON.parse(await abre(kb, nom.c)); if (x.at > (S.mio.at || 0)) S.mio = { ...S.mio, pg: x.pg, at: x.at }; } catch { } await Promise.all([...de('de').filter(([k]) => k.startsWith(y + '/')), ...de('cubrir').filter(([k]) => k.startsWith(y + '/')).map(([k, v]) => ['cubrir:' + k, v])].map(async ([k, v]) => { try { r[k] = JSON.parse(await abreMio(v.c)); } catch { } })); S.privados = r; };
const mios = tipo => Object.entries(S.privados).filter(([k]) => k.startsWith(`${S.con?.u}/${tipo}/`)).map(([k, v]) => ({ id: k.split('/').slice(2).join('/'), ...v }));

// ---------- GitHub
class Fallo extends Error { }
const pide = async (ruta, op = {}, con = S.con) => {
  const r = await fetch(API + con.r + '/' + ruta, { cache: 'no-store', ...op, headers: { Authorization: 'Bearer ' + con.t, Accept: 'application/vnd.github+json', ...(op.etag ? { 'If-None-Match': op.etag } : {}) } });
  if (r.status === 401) throw new Fallo('Tu código ya no sirve. Pídele otro al administrador.');
  if (r.status === 429 || r.status === 403) throw new Fallo('GitHub pide esperar un poco. Se intenta más tarde.'); if (r.status >= 500) throw new Fallo('GitHub no responde ahora. Se intenta más tarde.'); return r; };
const lee = async (ruta, etag, con) => { const r = await pide('contents/' + ruta, { etag }, con); if (r.status === 304) return { igual: true }; if (r.status === 404) return {}; if (!r.ok) throw new Fallo('No se pudo leer. Se intenta más tarde.'); const j = await r.json(); let c = j.content; if (j.encoding !== 'base64') c = (await (await pide('git/blobs/' + j.sha, {}, con)).json()).content; return { texto: enTexto(de64(c)), sha: j.sha, etag: r.headers.get('ETag') || '' }; };
let enRed = null, espera = 0, alCambiar = () => { };
const pronto = () => { clearTimeout(espera); espera = setTimeout(sincroniza, 900); };
const sincroniza = () => enRed ||= (async () => { try { await ponHora(); await (S.invitado ? visita() : S.con ? alDia() : 0); if (S.invitado || S.con) { S.red = ''; S.alDia = real(); } } catch (e) { S.red = e instanceof Fallo ? e.message : 'Sin internet. Lo que cambies se envía después.'; } finally { enRed = null; guarda(); alCambiar(); } })();
const visita = async () => { const r = await fetch('publico.json', { cache: 'no-cache' }); if (r.status === 404) { S.comun = {}; return; } if (!r.ok) throw new Fallo('No se puede leer ahora. Se intenta más tarde.'); S.comun = (await r.json()).p || {}; };
const alDia = async () => {
  const con = S.con;
  for (let vez = 0; ; vez++) {
    const a = await lee('comun.json', vez ? '' : S.etag); if (S.con !== con) return;
    if (!a.igual) { if (!a.texto) throw new Fallo('No se encuentran los datos.'); S.comun = junta(S.comun, JSON.parse(a.texto).p); S.sha = a.sha; S.etag = a.etag; }
    if (!S.pend.length) break; if (vez > 4) throw new Fallo('Otro teléfono está guardando a la vez. Se intenta después.');
    const van = S.pend.map(k => [k, S.comun[k]._t]), p = {}; Object.keys(S.comun).sort().forEach(k => { p[k] = S.comun[k]; });
    const r = await pide('contents/comun.json', { method: 'PUT', body: JSON.stringify({ message: 'Datos', content: b64(enBytes(JSON.stringify({ v: 1, p }))), sha: S.sha }) });
    if (r.status === 409 || r.status === 422) { await new Promise(f => setTimeout(f, 200 * (vez + 1))); continue; } if (!r.ok) throw new Fallo('No se pudo guardar. Se intenta después.');
    S.sha = (await r.json()).content.sha; S.etag = ''; S.pend = S.pend.filter(k => !van.some(([q, t]) => q === k && S.comun[k]._t === t)); break;
  }
  const m = await lee(`personas/${con.u}.json`, S.mio ? S.etagMio : ''); if (S.con !== con) return;
  if (!m.igual) { if (!m.texto) { if (!una('persona:' + con.u)) { olvida(); throw new Fallo('Tu cuenta ya no está. Habla con el administrador.'); } } else { const j = JSON.parse(await abre(con.k, m.texto)); if (S.mio && S.mio.h !== j.h) S.dentro = false; S.mio = j; S.etagMio = m.etag; S.con = { ...con, t: j.t }; } }
  await abreLoMio(); };
/** Conecta este navegador con el código que manda el administrador. */
const conecta = async c => { const a = await lee('comun.json', '', c); if (!a.texto) throw new Fallo('Ese código no abre los datos. Pídele otro al administrador.'); const p = JSON.parse(a.texto).p; if (!p['persona:' + c.u] || p['persona:' + c.u]._x) throw new Fallo('Ese código es de alguien que ya no está.'); let mio; const m = await lee(`personas/${c.u}.json`, '', c); try { mio = JSON.parse(await abre(c.k, m.texto)); } catch { throw new Fallo('Ese código ya no vale. Pídele otro al administrador.'); }
  Object.assign(S, vacio(), { con: { ...c, t: mio.t || c.t }, comun: p, sha: a.sha, etag: a.etag, mio, etagMio: m.etag, alDia: real() }); await abreLoMio(); guarda(); };
const entra = async (usuario, pin) => { const p = yo(); if (!p || !S.mio || llano(usuario.trim()) !== llano(p.u) || await huella(pin, S.mio.s) !== S.mio.h) return false; S.dentro = true; S.uso = Date.now(); guarda(); const d = hoy(), l = (S.privados[`${S.con.u}/abre/${d}`]?.l || []).concat(real()).slice(-12); await manda('abre', d, { l }); await manda('ver', 'v', { w: true, at: real() }); return true; };

// ---------- Lo ya leído
const persona = id => { const j = una('persona:' + id); return j ? { id, ...j, corto: `${(j.n || '').split(' ')[0]} ${(j.ap || '').split(' ')[0]}`.trim(), pila: (j.n || '').split(' ')[0], siglas: ((j.n || '')[0] || '') + ((j.ap || '')[0] || '') } : null; }, yo = () => S.con ? persona(S.con.u) : null;
const gente = () => de('persona').map(([id]) => persona(id)).sort((a, b) => Object.keys(ROLES).indexOf(a.r) - Object.keys(ROLES).indexOf(b.r) || a.n.localeCompare(b.n));
const areas = () => de('area').map(([id, j]) => ({ id, ...j })).filter(a => a.on !== false).sort((a, b) => (a.o || 0) - (b.o || 0) || a.n.localeCompare(b.n)), area = id => { const a = una('area:' + id); return a && a.on !== false ? { id, ...a } : null; };
/** Los ratos que alguien ha estado sin área, como Persona.fuera en la aplicación: los moderadores y quien lleva un rol propio. */
const SIN_TURNOS = '2026-12-28', ratos = p => !p || p.r === 'admin' ? [] : (p.fu || (p.r === 'actividades' && !p.ca ? SIN_TURNOS + '/' : '')).split(',').filter(x => x.includes('/')).map(x => x.split('/')), sinArea = p => ratos(p).at(-1)?.[1] === '', fueraEl = (p, d) => ratos(p).some(([a, b]) => a <= d && (!b || d < b)), etiqueta = p => p?.r === 'trabajador' && p.et ? una('rol:' + p.et) : null, lleva = p => p?.r === 'admin' || !!(etiqueta(p) || p?.r !== 'trabajador' && base(p))?.g, base = p => p ? { n: ROLES[p.r], ag: p.r === 'actividades', ...una('base:' + p.r) } : null, papel = p => etiqueta(p)?.n || base(p)?.n || '';
const turno = (p, d) => { const t = una(`turno:${p}/${d}`), q = t && persona(p); return t && !t.no && area(t.a) && q?.r !== 'admin' && !fueraEl(q, d) ? t : null; }, en = (a, d) => gente().filter(p => turno(p.id, d)?.a === a), /** Los días en que no se trabaja. Los pone el administrador desde la aplicación. */
  festivo = d => una('festivo:' + d), abreEl = (a, d) => !festivo(d) && (a.d || [0, 1, 2, 3, 4, 5, 6]).includes(diaSem(d)), noAbre = d => festivo(d) ? 'Festivo: ' + festivo(d).n : 'No abre';
/** El festivo de ese día o el que empieza en los tres siguientes, con los que van seguidos. */
const cierre = d => { let f = [0, 1, 2, 3].map(n => mas(d, n)).find(festivo); const l = []; while (f && festivo(f)) { l.push(f); f = mas(f, 1); } return l; };
/** Las áreas a cargo de alguien y las que puede ver, como en Modelo.kt. */
const rolDe = p => etiqueta(p) || base(p) || {}, suyas = p => { const r = rolDe(p), t = una('base:abajo') || p?.r !== 'abajo' ? r.z : 'patio', tr = p?.r === 'trabajador' && !etiqueta(p); return lleva(p) ? areas() : tr ? [] : areas().filter(a => r.as ? r.as.includes(a.id) : t === 'todo' || t === 'patio' && a.z || t === 'nave' && !a.z); };
const veo = (p = yo()) => { const r = rolDe(p); if (!p || S.invitado || lleva(p) || p.r === 'trabajador' && !etiqueta(p) || !(r.so ?? (p.r === 'abajo'))) return areas(); const l = suyas(p).map(a => a.id).concat([0, 1, 2, 3, 4, 5, 6].map(n => turno(p.id, mas(lunesDe(hoy()), n))?.a)); return areas().filter(a => l.includes(a.id)); }, leVeo = id => veo().some(a => a.id === id);
const puestoDe = p => { if (!p || p.r === 'admin' || sinArea(p)) return null; if (p.pu && area(p.pu)) return area(p.pu); const n = {}; for (let i = -14; i < 15; i++) { const t = turno(p.id, mas(hoy(), i)); if (t) n[t.a] = (n[t.a] || 0) + 1; } const k = Object.keys(n).sort((a, b) => n[b] - n[a])[0]; return k ? area(k) : null; };
/** «Trabajador de la nave, Tienda». A quien tiene un rol propio se le deja su nombre. */
const puedeAvi = p => lleva(p) || !!(rolDe(p).av ?? ['actividades', 'abajo'].includes(p?.r)), papelLargo = p => { const a = puestoDe(p); return !a ? papel(p) : p.r === 'trabajador' && !etiqueta(p) ? `${papel(p)} ${a.z ? 'del patio' : 'de la nave'}, ${a.n}` : `${papel(p)}. ${a.n}`; };
const actividades = () => de('act').map(([id, j]) => ({ id, ...j })).filter(a => /^\d{4}-\d\d-\d\d$/.test(a.d) && (!a.a || area(a.a))).sort((a, b) => a.d.localeCompare(b.d) || a.i.localeCompare(b.i)), puedeAct = () => !!(etiqueta(yo()) || base(yo()))?.ag || !!yo()?.ag || lleva(yo());
/** El local entero, como en Rincones.kt. Lo que es un área que se lleva va en `a`; lo demás, en `l`, para que las versiones de antes no escondan la actividad. */
const RINCONES = [['a1', 'Salón de juegos', 'juegos', 295], ['a6', 'Tienda', 'tienda', 95], ['terraza', 'Terraza', 'parque', 205], ['carniceria', 'Carnicería', 'carne', 20], ['ranchon', 'Ranchón', 'mesa', 40, 1], ['escenario', 'Escenario', 'escena', 320, 1], ['a4', 'Cafetería', 'taza', 50, 1], ['a2', 'Área de niños', 'molinete', 350, 1], ['cancha', 'Cancha', 'cancha', 30, 1], ['a3', 'Billar', 'billar', 150, 1], ['a5', 'Joven Club', 'joven', 235, 1], ['a7', 'Parqueo', 'parqueo', 265, 1], ['banos', 'Baños', 'banos', 220, 1], ['almacen', 'Almacén', 'almacen', 75, 1], ['patio', 'Todo el patio', 'arbol', 145, 1]].map(([id, n, ic, c, ab]) => ({ id, n, ic, c, ab: !!ab }));
const elRincon = id => { const a = id && una('area:' + id), r = RINCONES.find(x => x.id === id); return a ? { id, ...a, ab: a.on === false && r ? r.ab : !!a.z } : r || null; }, rincon = a => elRincon(a.l || a.a);
const rincones = () => { const l = [...RINCONES.slice(0, -1).map(r => elRincon(r.id)), ...areas().filter(a => !RINCONES.some(r => r.id === a.id)).map(a => elRincon(a.id)), RINCONES[RINCONES.length - 1]]; return [['Nave', l.filter(x => !x.ab)], ['Patio', l.filter(x => x.ab)]]; };
const PISTAS = [[/torneo|copa|campeon|competen/, 'trofeo'], [/cumple/, 'torta'], [/karaoke|canto|humor/, 'micro'], [/musica|concierto|baile|disco/, 'musica'], [/cine|pelicula/, 'cine'], [/inflable|fiesta|feria|celebra/, 'globos'], [/informatica|taller|curso|clase/, 'joven'], [/ciencia|robot/, 'ciencia'], [/lectura|libro|cuento/, 'libro'], [/reunion|equipo|familia/, 'equipo']];
const TIPOS = { trofeo: 'Torneo', torta: 'Cumpleaños', micro: 'Karaoke', musica: 'Música', cine: 'Cine', globos: 'Fiesta', joven: 'Taller', ciencia: 'Ciencia', libro: 'Lectura', equipo: 'Reunión' };
const dibujoDe = a => a.ic || PISTAS.find(p => p[0].test(llano(a.t)))?.[1] || rincon(a)?.ic || 'arbol';
const firma = l => [0, 1, 2, 3, 4, 5, 6].map(n => { const t = turno(S.con.u, mas(l, n)); return t ? `${t.a} ${t.i} ${t.f}` : ''; }).join('|'), vio = l => { const f = firma(l), v = una(`visto:${S.con.u}/${l}`)?.f; return /^\|+$/.test(f) ? '' : v == null ? 'nueva' : v === f ? 'si' : 'cambio'; };
/** El horario de la corriente de un día. Nada si no se ha dicho. */
const corriente = d => { const s = una('luz:' + d); if (s) return s.f || []; const r = de('corriente').sort((a, b) => a[0].localeCompare(b[0])).filter(([k]) => k <= d).pop(); if (!r || r[1].h && d > r[1].h || !r[1].l?.length) return null; const n = Math.round((aFecha(d) - aFecha(r[0])) / 864e5); return r[1].l[n % r[1].l.length].f || []; };
const tarifa = (l, d) => (l?.length ? [...l].reverse().find(x => x.d <= d) || l[0] : null)?.n || 0;
/** Quién falta unos días. Eso lo ven todos; el motivo y el pago, solo esa persona, y van en su archivo cifrado. */
const ausente = (p, d) => de('ausencia').find(([k, x]) => k.split('/')[0] === p && x.d <= d && d <= x.h)?.[1] || null, MOTIVOS = { v: ['Vacaciones', 'De vacaciones'], e: ['Enfermedad', 'De reposo'], o: ['Otro motivo', 'No trabajas'] };
const miFalta = d => (S.mio?.pg?.au || []).find(x => x.d <= d && d <= x.h && ausente(S.con.u, d) && !una(`turno:${S.con.u}/${d}`)) || null;
/** El día que se cobra faltando: null si ese día no falta; false si no se paga. */
const pagoFalta = d => { const x = miFalta(d); return !x ? null : !x.p || festivo(d) && !festivo(d).p ? false : x.t?.[d] ? { a: x.t[d], au: MOTIVOS[x.m]?.[0] } : null; };
/** Lo que se paga por cuidar una noche, y las que se cobran ese sábado: de la del sábado anterior a la del viernes. Como en Paga.kt. */
const pagaNoche = d => tarifa(S.mio?.pg?.ny, d) || tarifa(S.mio?.pg?.nt, d), noches = s => [7, 6, 5, 4, 3, 2, 1].map(n => mas(s, -n)).filter(d => deNoche(d)[0]?.id === S.con.u && pagaNoche(d) > 0).map(d => ({ d, n: pagaNoche(d), falta: (d + '/n') in (S.mio?.pg?.fa || {}) }));
/** Lo que toca descontar de los adelantos esa semana. Nunca más de lo que se gana: lo que no cabe pasa a la siguiente. Como cuotas() en Cuentas.kt. */
const cuotas = s => { const l = (S.mio?.pg?.ad || []).map(a => ({ ...a, de: sabadoDe(a.de || a.d), s: Math.max(1, a.s || 1) })).filter(a => a.de <= s || sabadoDe(a.d) <= s).sort((a, b) => a.de.localeCompare(b.de) || a.id.localeCompare(b.id)); if (!l.length) return []; const ya = {}; let w = [s, ...l.map(a => a.de)].sort()[0];
  for (; ; w = mas(w, 7)) { let hay = Math.max(0, bruta(w).total); const r = l.map(a => { const van = ya[a.id] || 0; if (van >= a.n || a.h && w >= a.h) return null; if (a.de > w) return { ...a, va: 0, queda: a.n }; const n = Math.round((aFecha(w) - aFecha(a.de)) / 6048e5) + 1, va = Math.max(0, Math.min((n >= a.s ? a.n : Math.floor(a.n * n / a.s)) - van, hay)); hay -= va; ya[a.id] = van + va; return { ...a, va, queda: a.n - van - va }; }).filter(Boolean); if (w >= s) return r; } };
const semana = s => { const b = bruta(s), a = cuotas(s); return { ...b, adelantos: a, total: b.total - a.reduce((t, x) => t + x.va, 0) }; };
/** La semana que se cobra ese sábado, de lunes a sábado, sin descontar los adelantos. */
const bruta = s => { const g = S.mio?.pg || {}, dias = [5, 4, 3, 2, 1, 0].map(n => mas(s, -n)).map(d => [d, pagoFalta(d) ?? (fueraEl(yo(), d) ? d >= SIN_TURNOS && (!festivo(d) || festivo(d).p) && (yo().r !== 'trabajador' || tarifa(g.yo, d) > 0) && { a: yo().r === 'actividades' ? 'act' : yo().r === 'abajo' ? 'patio' : 'rol', fe: !!festivo(d) } : una(`turno:${S.con.u}/${d}`) || festivo(d)?.p && festivo(d).t?.[S.con.u] && { ...festivo(d).t[S.con.u], fe: true })]).filter(x => x[1] && !x[1].no).map(([d, t]) => ({ d, a: t.a, fe: t.fe, au: t.au || miFalta(d) && MOTIVOS[miFalta(d).m]?.[0], falta: d in (g.fa || {}), n: tarifa(g.yo, d) || tarifa(g.ar?.[t.a], d) })), otros = (g.ex || []).filter(x => sabadoDe(x.d) === s).map(x => ({ x: x.x || (x.n > 0 ? 'Extra' : 'Descuento'), n: x.n, d: x.d }));
  [6, 5, 4, 3, 2, 1, 0].map(n => mas(s, -n)).forEach(d => [[d, 'Entrada'], [d + '/s', 'Salida']].forEach(([k, q]) => { const r = g.en?.[k]; if (r?.m > 0 && !(d in (g.fa || {}))) otros.push({ x: q + ' no aceptada', n: -r.m, d }); })); const noc = noches(s); return { dias, noches: noc, otros, total: [...dias, ...noc].filter(x => !x.falta).reduce((t, x) => t + x.n, 0) + otros.reduce((t, x) => t + x.n, 0), pagada: g.co?.[s] || 0 }; };
const saludo = h => h >= 5 && h < 12 ? 'Buenos días' : h >= 12 && h < 19 ? 'Buenas tardes' : 'Buenas noches';
/** Quien nació un 29 de febrero lo celebra el 28 cuando el año no lo trae. */
const cumplen = d => gente().filter(p => p.cu && (p.cu === d.slice(5) || p.cu === '02-29' && d.slice(5) === '02-28' && aFecha(mas(d, 1)).getMonth() === 2));
const avisos = () => de('aviso').map(([id, x]) => ({ id, ...x })).sort((p, q) => q.at - p.at), leyo = (a, p) => una(`leido:${a.id}/${p}`)?.at || 0, leen = a => gente().filter(p => p.r !== 'admin' && p.id !== a.by), sinLeer = () => avisos().filter(a => a.by !== S.con.u && real() - a.at < 7 * 864e5 && !leyo(a, S.con.u));

// ---------- Cambios de turno entre compañeros. Uno propone, el otro responde y el administrador decide desde la aplicación.
const trueques = () => de('trueque').map(([id, j]) => ({ id, ...j, si: una('truequeq:' + id), ok: una('truequea:' + id) })).sort((a, b) => b.at - a.at), empieza = (p, d) => { const t = turno(p, d); if (!t) return 0; const f = aFecha(d); f.setHours(0, min(t.i), 0, 0); return +f; };
const sePuede = t => { const ya = +enCuba(), luego = (p, d) => empieza(p, d) > ya; if (!persona(t.q) || turno(t.p, t.d)?.a !== t.a || !luego(t.p, t.d)) return false; return !t.v ? !turno(t.q, t.d) : t.v === t.d ? turno(t.q, t.d)?.a === t.b && luego(t.q, t.d) : !turno(t.q, t.d) && !turno(t.p, t.v) && turno(t.q, t.v)?.a === t.b && luego(t.q, t.v); };
const trato = t => t.ok ? t.ok.ok ? 'si' : 'no' : t.si && !t.si.ok ? 'nopuede' : !sePuede(t) ? 'caduco' : t.si ? 'jefe' : 'espera';
const breve = d => `${DIAS[diaSem(d)]} ${+d.slice(8)}`, dichoT = (t, y = S.con.u) => { const a = una('area:' + t.a)?.n || 'su área', b = una('area:' + t.b)?.n || 'su área', p = persona(t.p)?.pila || 'Alguien', q = persona(t.q)?.pila || 'alguien', x = breve(t.d), v = t.v && breve(t.v);
  if (t.p === y) return !t.v ? `${q} trabaja por ti el ${x} en ${a}.` : t.v === t.d ? `El ${x} vas a ${b} y ${q} a ${a}.` : `${q} trabaja por ti el ${x} en ${a}, y tú por ${q} el ${v} en ${b}.`;
  return !t.v ? `Trabajas por ${p} el ${x} en ${a}.` : t.v === t.d ? `El ${x} vas a ${a} y ${p} a ${b}.` : `Trabajas por ${p} el ${x} en ${a}, y ${p} por ti el ${v} en ${b}.`; };
const porCambiar = p => Array.from({ length: 14 }, (_, n) => mas(hoy(), n + 1)).filter(d => turno(p, d)), conQuien = d => gente().filter(p => p.id !== S.con.u && p.r !== 'admin' && !sinArea(p) && turno(p.id, d)?.a !== turno(S.con.u, d)?.a && !ausente(p.id, d));

// ---------- Actividades pedidas y reuniones en persona, como en Solicitudes.kt
const otrasDe = a => actividades().filter(x => x.d === a.d && !x.sus && x.id !== a.id), pidePermiso = a => !lleva(yo()) && (!puedeAct() || una('act:' + a.id)?.d !== a.d && otrasDe(a).length > 0);
const misSolic = () => de('solic').map(([id, j]) => ({ id, ...j, r: una('solicr:' + id) })).filter(x => x.p === S.con.u && x.d >= hoy()).sort((a, b) => b.at - a.at), DECIDIDO = { 2: ['v', 'Aprobada'], n: ['v', 'Aprobada'], j: ['v', 'Se hacen juntas'], v: ['ro', 'No aprobada'] };
const reuniones = () => de('reunion').map(([id, j]) => ({ id, ...j })).filter(x => (x.q || []).includes(S.con.u) || x.by === S.con.u).sort((a, b) => (a.d + a.h).localeCompare(b.d + b.h)), dijo = (x, p = S.con.u) => { const r = una(`reunionr:${x.id}/${p}`); return r && r.f === x.d + ' ' + x.h ? r : null; }, porVenir = () => { const a = enCuba(), t = hoy() + ' ' + String(a.getHours()).padStart(2, '0') + ':' + String(a.getMinutes()).padStart(2, '0'); return reuniones().filter(x => !x.sus && x.d + ' ' + x.h > t); };

// ---------- Fotos de las actividades
const cajon = {}; const verFoto = async id => { if (cajon[id]) return cajon[id]; const r = await fetch(`${API}${S.con.r}/contents/fotos/${id}.jpg`, { headers: { Authorization: 'Bearer ' + S.con.t, Accept: 'application/vnd.github.raw+json' } }); if (!r.ok) throw new Fallo('No se pudo ver la foto.'); return cajon[id] = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'image/jpeg' })); };
/** Achica la foto. Al volver a guardarla se pierde lo que traía escondido, como el lugar. */
const achica = async (f, hd) => { const u = URL.createObjectURL(f); try { const i = new Image(); i.src = u; await i.decode(); const k = Math.min(1, (hd ? 2200 : 1100) / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return await new Promise(ok => c.toBlob(ok, 'image/jpeg', hd ? .86 : .72)); } finally { URL.revokeObjectURL(u); } };
const subeFoto = async b => { const id = nuevoId(), r = await pide(`contents/fotos/${id}.jpg`, { method: 'PUT', body: JSON.stringify({ message: 'Foto', content: b64(new Uint8Array(await b.arrayBuffer())) }) }); if (!r.ok) throw new Fallo('No se pudo subir la foto.'); cajon[id] = URL.createObjectURL(b); return id; };
const quitaFoto = async id => { try { const r = await pide(`contents/fotos/${id}.jpg`); if (r.ok) await pide(`contents/fotos/${id}.jpg`, { method: 'DELETE', body: JSON.stringify({ message: 'Foto', sha: (await r.json()).sha }) }); } catch { } };
/** Quién cuida una noche: lo cambiado a mano o la ronda de dos y dos. */
const deNoche = f => { let q = una('noche:' + f); if (!q) { const r = de('ronda').filter(([k]) => k <= f).sort((a, b) => a[0].localeCompare(b[0])).pop(); if (r && f <= r[1].h) q = Math.floor(Math.round((aFecha(f) - aFecha(r[0])) / 864e5) / 2) % 2 ? r[1].b : r[1].a; } if (!q || !q.p && !q.n) return []; const n = q.n || 'Quien ya no está'; return [persona(q.p) || { id: 'noche ' + n, corto: n, siglas: n.split(' ').map(x => x[0]).join('').slice(0, 2) }]; };
/** Quién está en el salón ahora y quién viene después: de 7 am a 7 pm, o de 7 pm a 7 am. */
const enElSalon = (a = enCuba()) => { const s = area(una('ajuste:inventario')?.a || 'a1'), h = a.getHours(), d = hoy(); if (!s) return null; const D = f => ({ d: f, luna: false, horas: '7 am a 7 pm', gente: en(s.id, f), abre: abreEl(s, f) }), N = f => ({ d: f, luna: true, horas: '7 pm a 7 am', gente: deNoche(f), abre: true }); return { s, ya: h < 7 ? N(mas(d, -1)) : h < 19 ? D(d) : N(d), luego: h < 7 ? D(d) : h < 19 ? N(d) : D(mas(d, 1)) }; };
/** Si le toca ver en Inicio quién está en el salón: a quien trabaja allí hoy y a quien hace la noche. Igual que en la aplicación. */
const veElSalon = (u, x = enElSalon()) => !!x && (persona(u)?.r === 'admin' || turno(u, hoy())?.a === x.s.id || x.ya.gente.some(p => p.id === u) || x.luego.d === hoy() && x.luego.gente.some(p => p.id === u));
/** Cómo va una actividad de hoy. */
const vaAct = (a, t = enCuba()) => { const m = t.getHours() * 60 + t.getMinutes(), i = min(a.i), f = min(a.f) <= i ? 1440 : min(a.f); return a.sus ? ['ro', 'Suspendida'] : m >= f ? ['', 'Terminó'] : m >= i ? ['v', 'Ahora'] : i - m <= 60 ? ['am', `En ${i - m} min`] : null; };
/** El turno de ahora: también el de anoche si pasó de medianoche. */
const jornada = () => { const h = hoy(), y = S.con.u, haz = d => { const t = turno(y, d); if (!t) return null; const i = aFecha(d); i.setHours(0, min(t.i), 0, 0); const dura = min(t.f) > min(t.i) ? min(t.f) - min(t.i) : min(t.f) - min(t.i) + 1440, f = new Date(+i + dura * 6e4); return { d, t, i, f, cruza: min(t.f) <= min(t.i), e: S.privados[`${y}/e/${d}`], s: S.privados[`${y}/s/${d}`] }; }; const a = haz(mas(h, -1)); return a?.cruza && !a.s && +enCuba() < +a.f + (a.e ? 5 * 36e5 : 0) ? a : haz(h); };
const marca = async (salida, h, j) => { const cae = !j.cruza ? j.d : min(h) < min(j.t.i) ? mas(j.d, 1) : j.d; await manda(salida ? 's' : 'e', j.d, { h, hd: cae, at: real(), sr: !navigator.onLine || !!S.red, rm: false }); cambia({ ['esta:' + S.con.u]: salida ? null : { d: j.d } }); };
/** Quién está trabajando ahora en cada área que puede ver: marcó que empezó y no que terminó. Igual que en la aplicación. */
const ahoraEn = (t = +enCuba()) => { const r = {}; if (S.invitado || !yo()) return r; gente().forEach(p => { const d = una('esta:' + p.id)?.d, x = d && turno(p.id, d); if (!x || !leVeo(x.a)) return; const f = aFecha(d); f.setHours(0, min(x.f) + (min(x.f) <= min(x.i) ? 1440 : 0) + 120, 0, 0); if (t < +f) (r[x.a] ||= []).push(p); }); return r; };
const ofertas = () => Object.entries(S.privados).filter(([k]) => k.startsWith('cubrir:')).map(([k, v]) => { const [, a, d] = k.slice(7).split('/'), r = S.privados[`${S.con.u}/cubre/${a}/${d}`]; return { a, d, ...v, r: r && r.o === v.at ? r : null }; }).filter(o => !o.v && !o.r && o.d >= hoy() && area(o.a) && !en(o.a, o.d).length);
