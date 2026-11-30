# Image-generator prompts for the look (2026-11-30)

Reference images only, for inspiration: the shipped character stays a layered vector (SVG/Rive)
so it can be drawn the same at every stage and animated. Numbers in the prompts match the app's
real data for a user 12 days in (timeline: next stage "Sleep usually settles" at 3 weeks).

## 1. Home screen, night

```text
A single high-fidelity iOS app screenshot, portrait 9:19.5, flat front view, no phone frame, no hands, no perspective.

App: "I Don't Vape", a friendly quit-vaping app for people aged 18-30. Quality bar: an Apple Design Award winner. Warm and personal like Finch, premium depth like Opal.

Background: night sky, deep navy fading to indigo at the top, a few tiny soft stars, subtle grain.

Hero, top half: an original cute cloud character, the user's "breath buddy". Soft 3D vinyl-toy look: rounded puffy silhouette, gentle gradients, soft rim light from above, a faint glow behind it, a soft shadow below as if it floats. Big glossy dark eyes with white highlights, small pink blush, calm happy smile. Bright white, because the user is doing well.

Under the cloud: a big rounded bold number "12" and a small label "days vape-free".
Then one line: "Next: sleep usually settles · in 9 days" with a thin rounded progress line under it.
Two small cards side by side: "772 Kč" / "not spent", and "1" / "craving beaten".
One large full-width rounded button, warm coral red: "I'm craving".
A small row with a green check: "Checked in today".
Top bar: a small pill "Free for 3 more days" on the left, two thin line icons (chart, settings) on the right.

Typography: SF Pro Rounded, generous spacing, 20 pt side margins, iOS 18 materials. Text in English, exactly as written, sharp and readable. No other text, no emojis, no stock icons, no watermark, no clutter.
```

## 2. Character sheet: the cloud through the stages

```text
Character design sheet, 5 poses in one row on a plain soft-blue background, same original cute cloud character in each, soft 3D vinyl-toy look, consistent proportions, eyes and lighting. Under each a small label.

1 "Day 1": grey, heavy, a little droopy, tired worried eyes, a few small rain drops below.
2 "Day 3": lighter grey, neutral face, one or two drops.
3 "Day 12": bright white, calm happy smile, closed happy eyes, small blush.
4 "Day 30": white and puffier, big smile, a small sun peeking out behind it.
5 "Day 90": glowing white, joyful open smile, a soft rainbow arcing fully behind it.

Same character in all five, only colour, mood and small props change. Clean, premium, kid-friendly but not childish. No other text, no watermark.
```

## 3. Owner's generated reference (2026-11-30): `ref-3d-night-owner.webp`

Owner likes it and is torn between it and the flat 2D cloud. Keep from it: the dusk sky with
soft lilac clouds and a moon, the fluffy cloud resting on a rock, glass cards, lilac palette.
Drop: "240 puffs avoided" and "3 days health gained" (the app has no data for either) and the
"Keep going" button (the main action is "I'm craving").

### Edit prompts: one clean scene per stage, from that same image

Run each as an edit of the reference image so the cloud, rock and framing stay identical.

```text
Edit this image: remove all text, cards and buttons. Keep exactly the same scene, camera, cloud character, rock, moon and sky. Extend the sky so the image is a clean vertical background 9:19.5 with the cloud on its rock in the upper-middle and calm empty sky below it for app UI. No text.
```

Then, each starting from that clean scene:

```text
Day 1: same scene and same cloud character, but the cloud is grey and heavy, a little droopy, with tired worried eyes and a light drizzle falling from it onto the rock. Sky darker and hazier, the moon behind thin fog. Nothing else changes. No text.
```

```text
Day 3: same scene and same cloud character, the cloud light grey, calm neutral face, eyes open, two or three small drops. Haze thinning, the moon visible. Nothing else changes. No text.
```

```text
Day 30: same scene and same cloud character, the cloud bright white and a little puffier, big happy smile, the sky turning to a soft dawn with the first warm light at the horizon. Nothing else changes. No text.
```

```text
Day 90: same scene and same cloud character, the cloud glowing white, joyful open smile, clear morning sky with sunrise light and a soft rainbow behind it. Nothing else changes. No text.
```
