# Kerbside

Photograph a car in Israel and the app tells you the brand, model, year, estimated market value
and rarity, then adds it to your garage. It costs nothing per scan: the phone reads the number plate
itself, and the rest comes from the Ministry of Transport's free open data. Compare garages with friends and compete in groups.
One codebase for iPhone and Android (Expo / React Native), with a Supabase backend.

## Try it now (demo mode)

```sh
npm install
npx expo start
```

Open it on a phone with Expo Go, or press `w` for the browser. Without a `.env` the app shows
sample garages and saves nothing, but the cars you add are looked up for real. Expo Go and the browser
can't read plates from photos, so you type them there; an installed build reads them itself.

## Make it real

1. Create a project at supabase.com, then from this folder:
   ```sh
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   npx supabase functions deploy
   ```
   Supabase's free plan is enough to start.
2. Copy `.env.example` to `.env` and fill in the project URL and publishable (anon) key.
3. In the Supabase dashboard, open Authentication > Emails > Reset password and put `{{ .Token }}` in the
   message, so people get the code the app asks for. Before launch, also set up your own email sender
   there: the built-in one only sends a few messages an hour.
4. Restart `npx expo start`.

Optional secret: `DAILY_SCAN_LIMIT` (default 30 per person).

For the app stores: `npx eas-cli@latest build`, with your own bundle id in `app.json`.

## How things work

- **Scanning.** The phone's own text recognition (Apple Vision or Google ML Kit) finds the plate; the photo
  isn't sent anywhere for that. If it can't read it, you type it. `supabase/functions/_shared/register.ts`
  turns the plate into a car using data.gov.il.
- **Prices** start from the official new price of that exact version and year, reduced by age. That is a rule of
  thumb, set in `valueShare()`. Privately imported cars have no official price, so they get a wide range.
- **Rarity** is how many like it are on the road in Israel: Common 10,000+, Uncommon 2,000+, Rare 300+,
  Epic 50+, Legendary 5+, Mythic below that. Ordinary models are counted with all their trims; sports,
  luxury and powerful ones by exact version.
- **Limits.** Only cars with an Israeli plate that are currently registered. Nothing checks that the photo shows the
  car the plate belongs to, so friends have to keep each other honest.
- **Languages.** English and Hebrew (right to left). The app follows the phone's language; switch in
  Account or on the sign-in screen, which restarts the app. All text is in `src/lib/strings.ts`.
  Brand and model names stay in English so duplicates and competitions work across languages.
- **Same car twice.** Refused when the plate matches, or when brand and model match and the years are less than
  four apart, which is roughly one generation.
- **Fair competitions.** Cars can only be created by the server from the register, so values can't be faked.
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
