import { supabaseAdmin } from '../supabaseClient.js';

let resolvedUserId = process.env.SHARED_USER_ID?.trim() || null;
let resolving = null;

async function resolveSharedUserId() {
  if (resolvedUserId) return resolvedUserId;

  // Se não configurou, tenta reaproveitar o único user_id já existente nos dados.
  const tables = ['expenses', 'income', 'categories', 'goals'];
  const found = new Set();

  for (const table of tables) {
    const { data, error } = await supabaseAdmin.from(table).select('user_id').limit(50);
    if (error) continue;
    for (const row of data ?? []) {
      if (row.user_id) found.add(row.user_id);
    }
  }

  if (found.size === 1) {
    resolvedUserId = [...found][0];
    console.log(`[auth] SHARED_USER_ID detectado automaticamente: ${resolvedUserId}`);
    return resolvedUserId;
  }

  if (found.size > 1) {
    throw new Error(
      `Há ${found.size} usuários nos dados. Defina SHARED_USER_ID no .env com o UUID que deve continuar sendo usado.`,
    );
  }

  // Conta nova: UUID fixo compartilhado do casal.
  resolvedUserId = 'a0000000-0000-4000-8000-000000000001';
  console.log(`[auth] Nenhum dado anterior — usando SHARED_USER_ID padrão: ${resolvedUserId}`);
  return resolvedUserId;
}

/** Sem login: todas as rotas usam o mesmo usuário compartilhado. */
export async function requireAuth(req, res, next) {
  try {
    if (!resolving) resolving = resolveSharedUserId();
    req.userId = await resolving;
    next();
  } catch (err) {
    resolving = null;
    console.error(err);
    res.status(500).json({ error: err.message });
  }
}
