# Flash Media — Portal informacyjny i CMS

Portal informacyjny poświęcony wydarzeniom sportowym w Polsce i na świecie oraz koncertom i festiwalom, przygotowany do darmowego hostingu na **Cloudflare Pages** z panelem redakcyjnym **Sveltia CMS** pod adresem `/admin/`.

## Struktura projektu

- `content/articles/` — artykuły i newsy w formacie Markdown (tworzone i edytowane w panelu `/admin/`).
- `content/pages/` — podstrony stałe (*O redakcji*, *Akredytacje i kontakt*, *Polityka prywatności*).
- `content/settings.json` — dane redakcji, adres e-mail i link do Instagrama.
- `static/` — pliki statyczne, grafiki i konfiguracja panelu `/admin/`.
- `build.mjs` — generator strony statycznej (bez zewnętrznych zależności npm, buduje stronę do folderu `dist/`).

## Jak budować lokalnie

```bash
node build.mjs
```

## Jak dodawać newsy po wdrożeniu

1. Otwórz `https://<twoj-adres>.pages.dev/admin/`.
2. Zaloguj się przyciskiem przez konto GitHub.
3. Kliknij **Artykuły i newsy** → **Nowy Artykuł**, dodaj zdjęcie i treść, a następnie zapisz/opublikuj.
4. Cloudflare Pages automatycznie przebuduje portal w kilkadziesiąt sekund.
