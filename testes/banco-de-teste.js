// Um Postgres de verdade, na memória, com o mesmo supabase.sql e clubes.sql do app e as regras de acesso valendo.
// Precisa do PGlite: aponte PGLITE para a pasta node_modules onde ele está (npm i @electric-sql/pglite).
const fs = require('fs'), path = require('path');

const IMITACAO = `
  create role anon; create role authenticated;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  -- o Supabase dá tudo por padrão nas tabelas novas: o clubes.sql tem de tirar
  alter default privileges in schema public grant all on tables to anon, authenticated;
`;

async function criarBanco(pessoas) {
  const { PGlite } = require(path.join(process.env.PGLITE || '', '@electric-sql/pglite'));
  const db = new PGlite();
  await db.exec(IMITACAO);
  for (const f of ['supabase.sql', 'clubes.sql', 'clubes-2.sql', 'clubes-3.sql', 'perfis.sql', 'contexto.sql']) await db.exec(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'));
  for (const p of pessoas) await db.query('insert into auth.users values ($1)', [p]);

  let fila = Promise.resolve();
  const nome = s => { if (!/^[a-z_]+$/.test(s)) throw new Error('nome inválido: ' + s); return `"${s}"`; };

  /* Faz o que a biblioteca do Supabase faria, como a pessoa `uid`. */
  function pedir(uid, { t, op, valores, filtros = [], ordem, de, ate, rpc, args }) {
    return (fila = fila.then(async () => {
      const params = [], p = v => (params.push(v !== null && typeof v === 'object' ? JSON.stringify(v) : v), '$' + params.length);
      let sql;
      if (rpc) sql = `select * from public.${nome(rpc)}(${Object.entries(args || {}).map(([k, v]) => `${nome(k)} => ${p(v)}`).join(', ')})`;
      else {
        const onde = () => filtros.length ? ' where ' + filtros.map(([k, v]) => `${nome(k)} = ${p(v)}`).join(' and ') : '';
        if (op === 'select') sql = `select * from public.${nome(t)}${onde()}${ordem ? ` order by ${nome(ordem)}` : ''}${de !== undefined ? ` limit ${+ate - +de + 1} offset ${+de}` : ''}`;
        else if (op === 'insert') { const k = Object.keys(valores); sql = `insert into public.${nome(t)} (${k.map(nome)}) values (${k.map(c => p(valores[c]))})`; }
        else if (op === 'update') sql = `update public.${nome(t)} set ${Object.entries(valores).map(([k, v]) => `${nome(k)} = ${p(v)}`)}${onde()} returning 1`;
        else sql = `delete from public.${nome(t)}${onde()} returning 1`;
      }
      try {
        await db.query(`select set_config('app.uid', $1, false)`, [uid]);
        await db.exec('set role authenticated');
        const r = await db.query(sql, params);
        const so = rpc && r.fields.length === 1 && r.fields[0].name === rpc;
        const data = so ? (r.fields[0].dataTypeID === 3802 ? r.rows[0][rpc] : null) : rpc ? r.rows[0] : r.rows;
        return { data, error: null };
      } catch (e) {
        return { data: null, error: { code: e.code, message: e.message } };
      } finally { await db.exec('reset role'); }
    }));
  }
  return { db, pedir };
}

module.exports = { criarBanco };
