# Image and video recipes

Use the user's files first. Otherwise use an image or video tool if the agent has one; otherwise `designforge render`. Never present generated pictures as real places, people or products.

## Still image prompt

`[shot] of [one subject], [material and state], placed [side opposite the text], lens [35mm wide | 85mm | macro], light [one direction, one colour, soft fill], background falling to [ground hex], palette [ground, accent], shallow depth of field, fine grain, no text, no logos, no watermark, [ratio], very high detail`

## Video prompt

`one continuous shot, no cuts, [slow push-in 5% | 15 degree orbit | locked], subject [one small motion], nothing enters or leaves frame, light constant, loopable, 6 seconds, 24 fps`

## Keep a set consistent

Write one style line (light, lens, grade, palette) and paste it into every prompt. Generate the hero first, then match the rest to it.

## Reject and regenerate when

Text or fake logos appear; hands or faces look wrong; the subject sits under the headline; light differs from the set; the picture could illustrate any business.

## Video without a video model

Copy `data/media/film.html` into the project, change object, colours and camera move, then `designforge render --entry film.html --seconds 6 --out assets/hero.mp4` (needs ffmpeg). Play it with the `scroll-film` effect. This gives clean 3D motion, not live-action footage; say so.
