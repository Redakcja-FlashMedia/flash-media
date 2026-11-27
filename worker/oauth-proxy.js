// Cloudflare Worker — GitHub OAuth proxy dla Sveltia CMS /admin
// Wklej ten kod w panelu Cloudflare: Workers & Pages → Create → Create Worker → Edit code
// Ustaw zmienne środowiskowe (Settings → Variables):
//   GITHUB_CLIENT_ID     = Client ID z GitHub OAuth App
//   GITHUB_CLIENT_SECRET  = Client Secret z GitHub OAuth App
//   ALLOWED_ORIGIN       = https://flash-media.pages.dev  (lub własna domena)

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = env.ALLOWED_ORIGIN || "*";

    // CORS preflight
    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": origin,
          "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
        },
      });
    }

    // Start OAuth flow
    if (url.pathname === "/auth") {
      const provider = url.searchParams.get("provider") || "github";
      if (provider !== "github") {
        return new Response("Unsupported provider", { status: 400 });
      }
      const state = url.searchParams.get("state") || "";
      const params = new URLSearchParams({
        client_id: env.GITHUB_CLIENT_ID,
        scope: "repo,user",
        redirect_uri: `${url.origin}/callback`,
        state,
      });
      return Response.redirect(`https://github.com/login/oauth/authorize?${params.toString()}`, 302);
    }

    // OAuth callback
    if (url.pathname === "/callback") {
      const code = url.searchParams.get("code");
      const state = url.searchParams.get("state") || "";
      if (!code) {
        return new Response("Missing code", { status: 400 });
      }

      const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: env.GITHUB_CLIENT_ID,
          client_secret: env.GITHUB_CLIENT_SECRET,
          code,
          redirect_uri: `${url.origin}/callback`,
        }),
      });
      const data = await tokenRes.json();
      if (!data.access_token) {
        return new Response("OAuth failed: " + JSON.stringify(data), { status: 400 });
      }

      const token = data.access_token;
      const payload = JSON.stringify({ token, provider: "github" });

      const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Autoryzacja</title></head>
<body>
<p>Autoryzacja zakończona. Zamykanie okna…</p>
<script>
  (function () {
    var origin = ${JSON.stringify(origin === "*" ? "*" : origin)};
    function send() {
      if (window.opener) {
        window.opener.postMessage("authorization:github:success:${escapeForPostMessage(payload)}", origin);
      }
    }
    // Decap/Sveltia protocol: najpierw authorizing, potem success
    if (window.opener) {
      window.opener.postMessage("authorizing:github", origin === "*" ? "*" : origin);
    }
    setTimeout(send, 100);
    setTimeout(function () { window.close(); }, 1000);
  })();
</script>
</body></html>`;

      return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
    }

    return new Response("Flash Media OAuth proxy — OK", { status: 200 });
  },
};

function escapeForPostMessage(s) {
  return s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}
```

Wait, there's an issue with embedding the payload inside the postMessage string. The Decap protocol expects the message to be a string like `authorization:github:success:{"token":"...","provider":"github"}`. Let me make sure the format matches.

Decap CMS expects: `authorization:<provider>:success:<json>` or `authorization:<provider>:error:<json>`.

So the postMessage should be a string: `"authorization:github:success:{\"token\":\"...\",\"provider\":\"github\"}"`.

My code does `postMessage("authorization:github:success:{...}", origin)`. Good. But I embedded the payload with escapeForPostMessage which escapes backslashes and quotes. That should produce valid JS string. Let me double check: payload = `{"token":"ghp_xxx","provider":"github"}`. escapeForPostMessage → `{\"token\":\"ghp_xxx\",\"provider\":\"github\"}`. Then the template string becomes `postMessage("authorization:github:success:{\"token\":\"ghp_xxx\",\"provider\":\"github\"}", origin)`. In JS, `\"` inside a double-quoted string is just `"`. So the actual string passed is `authorization:github:success:{"token":"ghp_xxx","provider":"github"}`. 

Now let me also update config.yml base_url. But base_url depends on the worker URL which we don't know yet. I'll set it to a placeholder and update after worker is deployed. Actually, let me leave a placeholder and instruct.

Actually, let me reconsider the whole approach. Maybe I should set up the worker via the Cloudflare API using the user's API token? The user hasn't provided a Cloudflare API token. They only signed up. So I need to guide them through the dashboard.

This is getting complex. Let me streamline: I'll give clear step-by-step instructions for:
1. Create GitHub OAuth App
2. Deploy worker via dashboard (paste code)
3. Set env vars
4. Update config.yml base_url + push

And answer the domain cost question.

Let me also handle Instagram. For Instagram, creating an account requires phone verification. I can guide the user to create it manually and then I'll update settings.json with the handle. Actually, I could use the browser to help, but phone verification needs the user. Let me ask the user for the Instagram handle they want, and offer to do browser-based creation with takeover if needed. Actually creating IG account is best done by the user on their phone. Let me ask.

Let me first update config.yml base_url placeholder comment and push the worker code. Actually, let me not push worker code to the site repo (it's not part of the site). Let me keep worker code as a separate file but maybe in a `worker/` folder. It's fine to commit it; it documents the setup. But it won't affect the site build since build.mjs only processes content/static. Let me check build.mjs to be sure it doesn't pick up worker folder.<|end|><|start|> fileList=$(find . -type f -not -path './.git/*'); echo "$fileList"