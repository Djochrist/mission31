// ============================================================
// Mission 31 : Client Supabase (visiteurs, installations et progression anonymes)
// ============================================================
// Variables d'environnement Vite (préfixe VITE_ obligatoire) :
//   VITE_SUPABASE_URL       = https://xxxxx.supabase.co
//   VITE_SUPABASE_ANON_KEY  = eyJhbGciOi...
//   VITE_SUPABASE_PUBLISHABLE_KEY est aussi accepté.
// Les variables NEXT_PUBLIC_* générées par Supabase sont acceptées via vite.config.js.
//
// Si l'une des deux est absente, le module reste désactivé et
// l'app continue de fonctionner normalement en mode local.
// ============================================================

import { createClient } from "@supabase/supabase-js";

function cleanEnv(value) {
  return String(value || "").trim().replace(/^['"]|['"]$/g, "");
}

function isValidSupabaseUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && parsed.hostname.endsWith(".supabase.co");
  } catch {
    return false;
  }
}

const SUPABASE_URL = cleanEnv(
  import.meta.env.VITE_SUPABASE_URL ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_URL
);

const SUPABASE_KEY = cleanEnv(
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
);

export const supabaseEnabled = Boolean(SUPABASE_URL && SUPABASE_KEY && isValidSupabaseUrl(SUPABASE_URL));

export const supabase = supabaseEnabled
  ? createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null;

// Identifiant client anonyme persistant (un par appareil).
const CID_KEY = "mission31:client_id:v1";
export function clientId() {
  let id = localStorage.getItem(CID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(CID_KEY, id);
  }
  return id;
}

// Enregistre l'utilisateur dès le premier lancement de l'app.
const REG_KEY = "mission31:registered:v1";
export async function registerUser(daysCompleted = 0) {
  if (!supabase) return false;
  const normalizedCompleted = Math.max(0, Math.min(31, Number(daysCompleted) || 0));

  try {
    const { error } = await supabase
      .from("mission31_users")
      .upsert(
        {
          client_id: clientId(),
          days_completed: normalizedCompleted,
          completed: normalizedCompleted >= 31,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "client_id" },
      );
    if (error) {
      console.warn("Supabase register failed:", error);
      return false;
    }
    localStorage.setItem(REG_KEY, "1");
    return true;
  } catch (err) {
    console.warn("Supabase register failed:", err);
    return false;
  }
}

// Upsert progression (appelé après chaque validation de lecture).
export async function syncProgress(completedCount) {
  if (!supabase) return;
  const payload = {
    client_id: clientId(),
    days_completed: completedCount,
    completed: completedCount >= 31,
    updated_at: new Date().toISOString(),
  };
  try {
    const { error } = await supabase
      .from("mission31_users")
      .upsert(payload, { onConflict: "client_id" });
    if (error) throw error;
    localStorage.setItem(REG_KEY, "1");
  } catch (err) {
    console.warn("Supabase sync failed:", err);
  }
}

// Marque l'installation PWA quand le navigateur expose l'événement.
export async function markInstalled() {
  if (!supabase) return;
  try {
    const { error } = await supabase
      .from("mission31_users")
      .upsert(
        {
          client_id: clientId(),
          installed: true,
          installed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "client_id" },
      );
    if (error) throw error;
    localStorage.setItem(REG_KEY, "1");
  } catch (err) {
    console.warn("Supabase install sync failed:", err);
  }
}

// Récupère les stats agrégées (RPC côté serveur).
// Retourne { total_users, installed_users, completed_missions, completion_rate } ou null.
export async function fetchGlobalStats() {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.rpc("mission31_get_stats");
    if (error) throw error;
    return Array.isArray(data) ? data[0] : data;
  } catch (err) {
    console.warn("Supabase stats failed:", err);
    return null;
  }
}

// ============================================================
// Espace Communauté — témoignages et partages
// ============================================================

// Poster un témoignage (statut "pending" jusqu'à approbation admin).
export async function postShare({ authorName, message, dayCompleted }) {
  if (!supabase) return { ok: false, error: "supabase_disabled" };
  const payload = {
    client_id: clientId(),
    author_name: (authorName || "Anonyme").trim().slice(0, 60),
    message: (message || "").trim().slice(0, 500),
    day_completed: dayCompleted || null,
    status: "pending",
  };
  try {
    const { error } = await supabase.from("mission31_shares").insert(payload);
    if (error) throw error;
    return { ok: true };
  } catch (err) {
    console.warn("postShare failed:", err);
    return { ok: false, error: err.message };
  }
}

// Récupère les témoignages approuvés (vue publique).
export async function getApprovedShares() {
  if (!supabase) return [];
  try {
    const { data, error } = await supabase
      .from("mission31_shares")
      .select("id, author_name, message, day_completed, created_at")
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(60);
    if (error) throw error;
    return data || [];
  } catch (err) {
    console.warn("getApprovedShares failed:", err);
    return [];
  }
}

// Admin : tous les témoignages (toutes statuts).
export async function adminGetShares() {
  if (!supabase) return [];
  try {
    const { data, error } = await supabase
      .from("mission31_shares")
      .select("id, author_name, message, day_completed, status, created_at")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw error;
    return data || [];
  } catch (err) {
    console.warn("adminGetShares failed:", err);
    return [];
  }
}

// Admin : mettre à jour le statut d'un témoignage.
export async function adminUpdateShare(id, status) {
  if (!supabase) return false;
  try {
    const { error } = await supabase
      .from("mission31_shares")
      .update({ status })
      .eq("id", id);
    if (error) throw error;
    return true;
  } catch (err) {
    console.warn("adminUpdateShare failed:", err);
    return false;
  }
}
