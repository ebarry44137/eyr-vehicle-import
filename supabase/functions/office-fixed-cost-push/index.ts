import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

function base64Url(input: Uint8Array | string) {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function importPrivateKey(pem: string) {
  const clean = pem
    .replace(/\\n/g, "\n")
    .replace("-----BEGIN PRIVATE KEY-----", "")
    .replace("-----END PRIVATE KEY-----", "")
    .replace(/\s+/g, "");

  const binary = atob(clean);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));

  return crypto.subtle.importKey(
    "pkcs8",
    bytes.buffer,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
}

async function googleAccessToken() {
  const clientEmail = Deno.env.get("FIREBASE_CLIENT_EMAIL") || "";
  const privateKeyPem = Deno.env.get("FIREBASE_PRIVATE_KEY") || "";

  if (!clientEmail || !privateKeyPem) {
    throw new Error("Faltan FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY.");
  }

  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64Url(
    JSON.stringify({
      iss: clientEmail,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    })
  );

  const unsigned = `${header}.${claims}`;
  const key = await importPrivateKey(privateKeyPem);
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(unsigned)
  );

  const assertion = `${unsigned}.${base64Url(new Uint8Array(signature))}`;

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    signal: AbortSignal.timeout(8000),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });

  const payload = await response.json();
  if (!response.ok || !payload?.access_token) {
    throw new Error(payload?.error_description || "No se obtuvo token OAuth de Google.");
  }

  return payload.access_token as string;
}

async function sendToToken(accessToken: string, token: string, data: Record<string,string>) {
  const projectId = Deno.env.get("FIREBASE_PROJECT_ID") || "eyr-vehicle-import";

  const response = await fetch(
    `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`,
    {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: {
          token,
          data,
          webpush: {
            headers: { Urgency: "high" },
            fcm_options: { link: data.url || "/app" },
          },
        },
      }),
    }
  );

  const body = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, body };
}

interface Delivery {
  notification_id: string;
  device_id: string;
  title: string;
  body: string;
  fcm_token: string;
  attempts: number;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response(null, { status: 405 });
  const secret = req.headers.get("x-eyr-scheduler");
  if (!secret) return new Response(null, { status: 401 });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data, error } = await db.rpc("claim_office_fixed_cost_push", { p_secret: secret });
  if (error) return new Response(null, { status: error.code === "42501" ? 403 : 500 });
  const deliveries: Delivery[] = data ?? [];
  if (!deliveries.length) return new Response(null, { status: 204 });

  try {
    const accessToken = await googleAccessToken();
    await Promise.allSettled(deliveries.map(async delivery => {
      const result = await sendToToken(accessToken, delivery.fcm_token, {
        title: delivery.title,
        body: delivery.body,
        url: "/app?view=finance&section=fixed-costs",
        tag: `office-fixed-cost-${delivery.notification_id}`,
        type: "OFFICE_FIXED_COST_DUE",
      });
      const unregistered = result.body?.error?.details?.some(
        (detail: { errorCode?: string }) => detail.errorCode === "UNREGISTERED"
      );
      if (result.ok || unregistered) {
        await db.rpc("complete_office_fixed_cost_push", {
          p_notification: delivery.notification_id,
          p_device: delivery.device_id,
          p_attempt: delivery.attempts,
        });
      }
    }));
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 502 });
  }
});
