# Kerbside

Photograph a car and the app tells you the brand, model, year, estimated market value and
rarity, then adds it to your garage. Compare garages with friends and compete in groups.
One codebase for iPhone and Android (Expo / React Native), with a Supabase backend.

## Try it now (demo mode)

```sh
npm install
npx expo start
```

Open it on a phone with Expo Go, or press `w` for the browser. Without a `.env` the app uses
sample data: scans return sample cars and nothing is saved. Looking up an Israeli plate is real
even in the demo.

## Make it real

1. Create a project at supabase.com, then from this folder:
   ```sh
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   npx supabase secrets set ANTHROPIC_API_KEY=...
   npx supabase functions deploy
   ```
   Get the key from platform.claude.com. Never put it in `.env`: that file is built into the app.
2. Copy `.env.example` to `.env` and fill in the project URL and publishable (anon) key.
3. In the Supabase dashboard, open Authentication > Emails > Reset password and put `{{ .Token }}` in the
   message, so people get the code the app asks for. Before launch, also set up your own email sender
   there: the built-in one only sends a few messages an hour.
4. Restart `npx expo start`.

Optional secrets: `DVLA_API_KEY` (UK plates), `DAILY_SCAN_LIMIT` (default 30 per person),
`ANTHROPIC_MODEL` (default `claude-opus-5-6`).

For the app stores: `npx eas-cli@latest build`, with your own bundle id in `app.json`.

## How things work

- **Prices** are estimated Israeli market prices in shekels, purchase tax included.
- **Languages.** English and Hebrew (right to left). The app follows the phone's language; switch in
  Account or on the sign-in screen, which restarts the app. All text is in `src/lib/strings.ts`.
  Brand and model names stay in English so duplicates and competitions work across languages.
- **Scanning.** The `identify-car` function sends the photo to Claude. If a plate is readable and
  its country has a lookup, Claude looks again with the official record in hand.
- **Typing a plate.** The Scan screen looks up any Israeli plate and shows the official record. Adding the car
  still needs a photo, and the typed plate only counts if its record matches the car in the picture.
- **Plate lookups in photos.** Israel and the Netherlands (open data, no key) and the UK (key needed; make
  and year only). Add countries in `supabase/functions/_shared/plates.ts`.
- **Same car twice.** Refused when the plate matches, or when brand and model match and the
  production years overlap. A different generation or variant is a new car.
- **Rarity** comes from the estimated number built: Common 500,000+, Uncommon 100,000+,
  Rare 20,000+, Epic 3,000+, Legendary 300+, Mythic below that.
- **Fair competitions.** Cars can only be created from a server-side scan, so values can't be faked.
- **Privacy.** Garages and photos are visible to friends and fellow group members only. The plate
  text is visible only to you, but a plate in the photo itself is not blurred.
- **Blocking and reports.** People can block or report each other. Read reports in the `reports` table in
  Supabase; app stores expect you to act on them.
- **Demo photos** are from Flickr (via Google's Open Images), CC BY 2.0, credited in Account and `src/lib/credits.ts`.

## Checks

```sh
npm run typecheck
npm run test:db          # needs Postgres installed locally
npm run test:functions   # needs Deno
```
