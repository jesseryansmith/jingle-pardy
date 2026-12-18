# Jingle-pardy!

A Christmas Jeopardy-style game for Ava, Aubry & Wyatt.

- **iPad (mirrored to the TV):** open the game link, tap "This is the game board".
- **Players:** scan the big QR code on the TV.
- **Host:** scan the small "Host only" QR code.

Clues, answers, player names/colors and the Supabase settings live in `data.js`.
Live play uses Supabase Realtime broadcast (no database tables). Everything else is a static site served by GitHub Pages.
