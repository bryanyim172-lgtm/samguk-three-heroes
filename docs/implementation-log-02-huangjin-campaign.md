# Implementation Log 02: Huangjin Campaign Vertical Slice

## Scope added
- Replaced the direct title-to-arena start with a village hub entry.
- Added a mission briefing for Chapter 1: Huangjin Rebellion.
- Added a three-part encounter flow: first group, reinforcements, Huangjin commander.
- Added commander health display and a campaign-complete result screen.
- Added the hero signature skill 청룡참: an area strike that consumes stamina, with keyboard/gamepad/mobile controls.
- Added hub rest action to restore health and stamina.
- Added commander equipment rewards: Huangjin commander's sword (+4 attack) and armor (+2 defense).
- Applied armor defense to incoming enemy damage.
- Persisted mission stage, defeated enemy indices, hero growth, equipment, and completion state in the local save.
- Preserved compatibility with the earlier numeric defeated-enemy save field.

## Build verification
- GitHub Actions PR build run for combat/campaign integration: 53131155853 (success).
- Follow-up build runs are triggered for the hub/equipment/save changes; final result must be checked before calling this milestone build-verified.

## Manual QA still required
- Mobile touch: joystick, attack, dodge, HUD safe areas.
- Desktop: WASD/arrows, Space/J attack, Shift/K dodge.
- Gamepad: left stick, button 0 attack, button 1 dodge.
- Verify the full encounter progression and commander reward.
- Reload during each wave and after completion to verify save restoration.
- Verify the game can load and play after the browser has been taken offline once the app shell and assets have been cached.

## Known limitations
- Character and environment meshes remain prototype geometry; they are not the final art target.
- No rigged character animation set or final combat VFX has been integrated yet.
- The first campaign's hub is functional for recovery and loadout display, but full inventory management and multiple mission selection remain future work.
- Automated CI verifies TypeScript compilation and Vite production bundling, not real-device rendering or combat feel.

## Repository safety
- Work remains on `ai/development`.
- Do not merge into `main` until the user completes final play testing and explicitly approves.


## Inventory and loot interface
- Added a hub-accessible equipment/loot panel with mobile-friendly list rows.
- The panel displays currently owned equipment, item categories, stat effects, and equipped status.
- Defeating the Huangjin commander adds the sword (+4 attack) and armor (+2 defense) to owned loot; starting a new game resets these campaign rewards.
- Inventory contents are derived from the existing saved equipment fields and mission completion state; item ownership is restored from the saved weapon/armor names when loading.



## Follow-up: hub navigation and equipment visuals
- Centralized overlay transitions so title, hub, inventory, briefing, and result screens explicitly hide/show each other.
- New Game now routes into the hub; the mission briefing is entered from the hub.
- Inventory open/close actions use explicit screen transitions and refresh owned equipment before display.
- Added player-attached visual equipment meshes that remain visible with either the GLB character or fallback character.
- Equipping the Huangjin commander's sword changes the blade/guard appearance; equipping the commander's armor changes chest/shoulder/skirt armor colors and materials.
- Equipment visuals refresh on equip, new-game reset, save restoration, and commander reward acquisition.

## Verification
- Development deployment for hub/inventory screen-transition correction: run 53152725243, success.
- Development deployment including equipment visual overlays: run 53152931343, success. The workflow's production build step also completed successfully.
- Latest development commit: 582aef785699521569cfb2bdedbeb7530b687493.
- Manual mobile verification is still pending. In particular, verify the hub inventory button, opening/closing inventory, equipment switching, and visual alignment on the actual device.

## Visual quality boundary
- The equipment overlays are prototype geometry and approximate attachment positions, not final character art or bone-attached equipment.
- The Quaternius GLB remains a temporary shared warrior model. Unique hero silhouettes, final armor meshes, hand-bone weapon attachment, and polished animation sets remain future art/animation work.



## Follow-up: combat feedback and animation pass
- Added a short defeat reaction for enemies: the character shrinks toward the ground before being hidden instead of disappearing instantly.
- Added restrained camera impact feedback on successful hits and player damage.
- Connected the existing GLB Sword_Attack and Sword_Attack2 clips to alternating combo steps; the third hit returns to the first sword clip.
- When the GLB is loaded, the model's existing Warrior_Sword mesh is recolored for the equipped sword instead of displaying a duplicate overlay sword. The fallback character continues to use the generated sword mesh.
- The combat build and development deployment for commit c59b43a3b0b34c2679f5b53a86314090d37722d7 both succeeded: PR build run 53153314013 and deployment run 53153309822.
- These changes remain prototype-level; real-device animation timing, sword alignment, and camera comfort still need manual QA.


## Follow-up: animation timing correction
- Confirmed the bundled warrior GLTF sword attack clips (Sword_Attack and Sword_Attack2) are each approximately 0.833 seconds long; the previous combat state returned to idle after 0.24 seconds, interrupting the motion.
- Extended the player attack and signature-skill state window to 0.78 seconds so the one-shot animation can reach its final frames before the idle transition.
- Extended the player hit reaction window to 0.5 seconds and the enemy hit visual window to 0.5 seconds, reducing premature interruption of the bundled hit reaction.
- Combo input remains available during the attack window through the existing shorter attack cooldown.
- This is a timing correction against the actual bundled clip durations; final animation feel and touch responsiveness still require device QA.


## Follow-up: skeletal armor attachment
- Added a reusable bone attachment helper to the temporary warrior visual.
- When the GLB loads, the generated armor group is reparented to the rig's verified `Torso` bone using a world-transform-preserving attach, so its current alignment is retained while it follows torso animation.
- If the GLB fails to load, the armor remains attached to the fallback player root as before.
- The weapon continues to use the model's existing `Weapon.R` / `Warrior_Sword` hierarchy.
- This is an initial torso-level attachment. Shoulder-specific armor weighting and final authored armor meshes remain future work; visual alignment still needs real-device QA.


## Follow-up: synthesized combat sound cues
- Added a small Web Audio sound layer with original synthesized cues for sword swings, hits, the signature skill, dodge, player damage, and campaign victory.
- AudioContext is created lazily only when a gameplay cue is triggered; no sound is started on page load, preserving browser autoplay restrictions and the quiet title-screen behavior.
- Audio errors are swallowed so blocked audio never interrupts combat.
- No external audio assets or music playback were added. Volume is kept restrained and cues are short; final mobile speaker/headphone balance remains a QA item.


## Follow-up: enemy role animation distinction
- Standard Huangjin enemies now use the first sword attack clip when entering their attack state.
- The Huangjin commander uses the second sword attack clip, a deeper crimson tint, and a gold weapon tint to strengthen boss readability without introducing an unapproved hero roster or new character identities.
- Movement, hit, and death states continue to use the existing rigged animation clips.
- This is a role distinction using the current shared prototype model; unique authored enemy and hero models remain future art work.


## Follow-up: deterministic sword animation playback
- Hardened animation action transitions by clearing stale action playback/fade state before each attack replay.
- Repeated attacks using the same combo clip now stop, reset, restore effective weight/time scale, and restart from frame zero.
- Different clips transition with a short cross-fade rather than leaving an earlier action's fade state active.
- The change addresses a playback-state failure mode in the animation controller; visual confirmation on the target mobile device is still required.
