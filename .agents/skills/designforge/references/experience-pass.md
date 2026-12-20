# Whole-page experience pass

Use for new sites, major redesigns and resumed visual work. Treat the creative
plan as a proposal. Preserve the user's approved direction and adapt to actual
content, available assets and device constraints.

## Before implementation

1. Walk from the hero to the final action. For each section identify its
   purpose, focal point, image or background treatment, typography, transition
   from the preceding section and the next action. Give the sections below
   the hero the same art-direction attention as the opening.
2. Map the approved reference traits to specific sections. For example, a
   stationary paper surface can frame changing photographs, or a pinned image
   can accompany a scroll-scrubbed text mask. An orbital gallery is appropriate
   only when it helps browse projects. Record which behavior is observed and
   which is an original interpretation.
3. Choose motion per section. Distinguish one-time entrance from continuous
   scroll progress. Specify forward and reverse behavior, text visibility,
   image transitions, hover and keyboard focus, touch controls and reduced
   motion. Consider variable-font weight or width animation only if the
   actual font supports it and layout remains stable.
4. For Three.js or other WebGL scenes, specify the visual purpose, asset
   loading, camera framing, lighting, render budget and a poster fallback.
   Pause off-screen and under reduced motion. If 3D adds little, use an
   appropriate image or CSS treatment. Do not promise a live scene before
   checking a supported browser.

## After implementation

1. Inspect the actual page at desktop and mobile, including intermediate
   scroll positions in both directions. Check readability, cropping, focus,
   hover, transitions, background contrast and loading states.
2. For a coordinated sequence, sample text and image properties at several
   section positions. Verify the intended relationship and that text is
   accessible when JavaScript fails or motion is reduced. Check pointer and
   keyboard paths independently.
3. For a live 3D scene, verify canvas rendering and scene readiness, not only
   the presence of a canvas. Check context loss, fallback and off-screen
   behavior where supported. Mark GPU rendering unverified if unavailable.
4. Fix the highest-impact observed defect and repeat the affected checks.
   Use up to three focused passes. Stop when acceptance criteria are met or
   report the remaining limitation with evidence. Keep aesthetic judgment
   separate from automated test results.

## Resume efficiently

Read saved decisions, active scope, changed files and the last evidence first.
Recheck whether that evidence still applies. Continue with the next unresolved
section or defect and record the result. Do not repeat the entire interview
or regenerate the plan unless requirements changed. A checklist tick alone
does not establish visual quality.
