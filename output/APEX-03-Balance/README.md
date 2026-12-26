# APEX / 03 Balance
### A three-leg camera stand for ESP32-S3-CAM N16R8 with OV5640

[Interactive model](https://reisenmiao.github.io/pico-sg90-lock-box/design/index.html?version=apex-03-balance#model) · [Parts inspector](https://reisenmiao.github.io/pico-sg90-lock-box/design/index.html?version=apex-03-balance&view=parts-inspector#model) · [Test prints](https://reisenmiao.github.io/pico-sg90-lock-box/design/index.html?version=apex-03-balance&view=print-list&category=test#model) · [Print list](https://reisenmiao.github.io/pico-sg90-lock-box/design/index.html?version=apex-03-balance&view=print-list#model)

![Front view of the stand with the phone centered between the legs](APEX-03-Balance.png)

The three straight Twin legs sit 120° apart. With the standard ring, the phone sits 14 mm above the desk. Face the rear camera toward the APEX lettering to clear the cable cover. The ring holds the Ø56 × 6 mm charger on a full-width 0.8 mm shim and exposes Ø53.2 mm of the charging face. A sliding cover hides the side lead as it drops through the deck. The cable runs underneath and exits beside the single rear leg. The camera hangs from three rigid sleeves, with its USB cable on the left.

[View the stand from an angle](Angle.png) · [Look straight down](Plan.png) · [Inspect the assembly in 3D](APEX-03-Balance-preview.glb)

## Split deck for the Prusa CORE One+

[Preview the deck options](https://reisenmiao.github.io/pico-sg90-lock-box/design/index.html?version=apex-03-balance&view=print-list&category=deck#model) · [Assembled split deck STEP](Core-One-Plus-deck.step)

Use these two jobs in place of Plate A on the [250 × 220 mm CORE One+ bed](https://www.prusa3d.com/p/core-one-plus/). The assembled diameter stays 244 mm. The three leg seats, charging puck, cable channel and sliding cover stay on the main section. The assembled STEP above shows the joint. The full stand model and Plate A keep the original one-piece deck.

| Print job | Contents | Placement |
| --- | --- | --- |
| [Job 1 · Main section](Core-One-Plus-A.3mf) | [01a main deck](01a-Deck-main-x1.stl) × 1 | 244 × 194.4 mm, centered with the long dimension along X |
| [Job 2 · Arc and links](Core-One-Plus-B.3mf) | [01b arc](01b-Deck-arc-x1.stl) × 1 and [01c connector](01c-Deck-link-x2.stl) × 2 | Flat, with nut pockets up |

Open each geometry-only 3MF separately in PrusaSlicer, select your CORE One+ profile and print at 100%. The main section leaves only 3 mm on each side. Disable the brim and check the skirt and first layer in the slicer preview. Rearrange other A1 plates for your own bed.

1. Clear any first-layer flare on the three dovetails. On a flat surface, lower the arc onto the main section from above. Each angled face has 0.25 mm nominal clearance. Keep the two undersides flush.
2. Place one connector in each top recess across the joint. The connectors sit 1 mm above the deck. Drop **four M2.5 metal nuts** (5 mm across flats, 2 mm thick) into the rectangular pockets with flats parallel to the long sides.
3. Insert **four extra M2.5 × 6 mm socket-head screws** from below. Tighten gradually, alternating sides. A 4.5 mm diameter, 2.5 mm high head sits 0.3 mm above the desk. Check that the joint stays flat, the guides slide freely and the actual phone clears both links before installing the camera. Physical load and print fit remain untested.

## Test prints

Use the [checklist](Test-prints.pdf) to run ten checks before printing the deck and full legs. The frame and suspension use metal M3 hardware. The phone guides, camera board and charger retainer use M2.5 hardware.

1. **[Frame joints and guides](Fit-checks.3mf)** — 8 pieces, about 1 h 30 min and 27.8 g of PETG. Try an M3 × 16 mm screw from below through the [deck seat](00a-Optional-joint-seat.stl) into the [foot](00b-Optional-joint-foot.stl). Check the head clears the desk. Reuse the pair from above in the outer hole of the [roof seat](00c-Roof-seat.stl) with the [leg top](00d-Leg-top.stl). Both joints should sit flush. Try one [guide](04a-End-guide-M2.5-x4.stl) with an M2.5 × 10 mm screw and nut in the [side track](00e-Side-track.stl) and [end track](00f-End-track.stl). Check 15 and 18 mm of travel respectively. The nut should slide without spinning, then hold when tightened. Check the [spacer](06-Spacer-x3.stl) measures 28 mm and accepts an M3 × 45 mm screw.
2. **[Camera mount](Camera-mount.3mf)** — 3 pieces. Try the optional [two-piece fastener sample 00h](00h-Panel-fastener-fit.stl) first. Use one kit screw and nut to check head clearance, full thread engagement and resistance to turning. Test the inner roof hole, spacer and empty pendant together on the bench with the M3 × 45 mm screw and nut. Check both ends sit flat and disassemble. With the board unplugged, test the two slotted panels and the USB supports as described in “Assemble the camera” below. Check the real board against the estimated geometry before tightening.

3. **[Ring fit test](Charger-ring-test.3mf)** — 4 pieces. Try the seat, Ø56 × 0.8 mm shim, cable cover and ring together. Check the lead clearance and puck retention as described below.

**Alternative clip test** — The [standard clip test](Charger-test.3mf) and PDF checklist cover the four-stop version. Use the [sample seat](00g-Charger-seat.stl) to try the cover with one M2.5 × 10 mm screw, then fit the [four stops](10-Charger-stop-x4.stl). Try your USB plug in the slot. Check stop travel, charger height and cable clearance under the [sliding cover](12-Cable-cover-x1.stl) using the steps below. The plate tests the [0.8 mm shim](11-Charger-shim-0.8mm.stl) and the standard stops. To test the raised assembly, use the [raised set](Charger-raised.3mf) on the same seat. Check that the puck has a low or bottom cable exit before fitting the cover.

**After all ten checks pass**, keep 04a, 05, 06, both panels (09), the ring or four matching stops (10), the cover (12) and the matching shim (11). Set aside samples 00a–00h. Print [Plate A](Plate-A.3mf) and [Plate B after tests](Plate-B-after-tests.3mf) for the remaining 12 pieces. Skip the regular Plate B and Charger mount plates.

Slice the revised camera and charger plates in Bambu Studio for current time and material estimates. The frame test was estimated on an A1 with a 0.4 mm nozzle, 0.20 mm layers, four walls, 20% infill, one color, Generic PETG, no supports and no brim. The 3MFs contain geometry and placement only. Set your printer and material in the slicer. Physical fit and charging remain unverified.

## Other ways to print the stand

- **New build without tests** — Print [Plate A](Plate-A.3mf), [Plate B](Plate-B.3mf) and the [ring kit](Charger-ring.3mf) for 20 printed pieces. The kit includes the ring, Ø56 × 0.8 mm shim and sliding cover. The alternative clip kits below use the same deck.
- **Converting an APEX / 03 Twin** — Print [Plate A](Plate-A.3mf), [Conversion B](Conversion-B.3mf) and the [ring kit](Charger-ring.3mf). Reuse the three legs, three sleeves and their M3 hardware.
- **Adding charging to an earlier Balance** — Replace the [deck](01-Deck-x1.stl) and print the [ring kit](Charger-ring.3mf). Keep all existing M2.5 guides. Replace any M3 guides with the matching [side guides](04b-Side-guide-M2.5-x2.stl) or [end guides](04a-End-guide-M2.5-x4.stl).
- **Hiding the cable on a Balance with charger stops** — Print [Plate A](Plate-A.3mf) and the [sliding cover](12-Cable-cover-x1.stl). Reuse the M2.5 guides and hardware. To retain the puck, replace the original stops and shim as a set.
- **Updating the camera mount** — Reprint the [camera mount](Camera-mount.3mf) as a set. The deeper rectangular nut pockets in the pendant and the screw head recesses in both orange panels work together to fit 10 mm screws.

Choose only one frame B plate for your build. The standard A1 layouts use a 256 × 256 mm bed. Plate A leaves 6 mm per side before adding any brim. Check the bed exclusions in your slicer.

### Optional printed hex-head screws and nuts

[Inspect the screw head](https://reisenmiao.github.io/pico-sg90-lock-box/design/index.html?version=apex-03-balance&view=parts-inspector&part=Printed16#model) · [Print screws](https://reisenmiao.github.io/pico-sg90-lock-box/design/index.html?version=apex-03-balance&view=print-list&category=screws#model)

The six 16 mm screws, three 45 mm screws and optional 60 mm screws have external hex heads with [M3 head dimensions](https://art-med-sklep.com/file/6196/_.pdf#page=1) of 5.5 mm across flats and 2 mm high. Each has a 0.2 mm edge bevel and a straight slot (−) for access in narrow recesses. The 1 mm wide slot opens through both opposite flats and spans 5.5 mm at its floor. It is 0.92 mm deep, leaving 1.08 mm of material beneath it. Reuse the printed nuts, joint samples and frame.

The hex measures 6.35 mm across corners. The tightest counterbores give about 0.17 mm of radial clearance in the print meshes. The three lower heads clear the desk by 1.4 mm in CAD on both deck versions. A 5.5 mm socket may be too wide to enter the recess, so use the slot there.

Use metal M2.5 hardware for the six phone guides, charger ring or four stops, and sliding cable cover. Use M2.5 × 10 mm nylon screws for both USB posts and both orange panels. The nine frame positions accept the printed pairs below for an unloaded trial assembly. **Use a printed screw with its matching printed nut only.** Their 3.1 mm diameter, 1.2 mm pitch threads are incompatible with standard M3 hardware.

For a Bambu Lab A1 with a 0.4 mm nozzle, open the [PETG screw project](Balance-Screws-A1-PETG.3mf) in Bambu Studio. Choose plate 1 for the test pair. Plate 2 contains the complete set. Slice the selected plate after checking your printer, filament and bed. The supplied profile uses textured PEI. For other printers, use the two geometry-only files below.

1. Print the [wrench, socket, screw and nut test plate](Driver-test.3mf) or the [thread test](Thread-test.3mf) for just the screw and nut. Keep the screw head on the bed, slot facing down and threads pointing up. Use PETG at 100% scale, a 0.4 mm nozzle, 0.12 mm layers, a 0.20 mm first layer, four walls, 100% aligned rectilinear infill and no supports. Apply a 4 mm outside brim to the screw. Keep the slot clear.
2. Trim the brim from both slot exits and check that all six corners turn freely in samples 00a and 00c. Try the flat end of 07a in the slot. Start the nut on the tapered tip by hand, turn it along the thread and back it off. Test the pair in the joint samples. Tighten gently until seated. Stop if the blade slips or the threads bind or skip.
3. Print [Plate C](Plate-C.3mf) once the test pair fits. It contains all nine pairs. The 16 and 45 mm screw meshes passed checks for closed surfaces and unchanged thread geometry. Tool fit and load capacity still need physical testing. **Fit the metal hardware below before installing the camera or phone.**

| Individual STL | Quantity | Position |
| --- | ---: | --- |
| [07a · Hex wrench with M3 nut seat](07a-Hex-driver-x1.stl) | 1 | Hand tool for the printed pairs |
| [07b · 16 mm hex-head screw](07b-Printed-screw-16-x6.stl) | 6 | Three feet and three roof joints |
| [07c · 45 mm hex-head screw](07c-Printed-screw-45-x3.stl) | 3 | Roof through spacer to empty pendant |
| [07d · Vertical socket](07d-Inline-socket-x1.stl) | 1 | Removable attachment for the 07a wrench |
| [07e · Tool card](07e-Tool-card-x1.stl) | 1 | Two fixed sockets and the dial bearing |
| [07f · Gear-style thumbwheel](07f-Thumbwheel-x1.stl) | 1 | Thumbwheel and vertical socket printed together |
| [07g · 60 mm suspension screw](07g-Printed-screw-60-x3.stl) | 3 optional | Unloaded trial with three equal spacer stacks |
| [08 · Matching nut](08-Printed-nut-x9.stl) | 9 | One per screw, 5.5 mm across flats and 2.4 mm thick |

**Optional 60 mm suspension test.** [Suspension-60.3mf](Suspension-60.3mf) contains three copies of 07g. Use these in place of the three 45 mm printed screws for an **unloaded fit check only**. Reuse three printed nuts (08). The last 25.2 mm of each screw is threaded. Allow 41–56 mm of grip, measured from the underside of the head to the face of the nut.

Use three equal spacer stacks, each 28–43 mm tall. Keep each 28 mm sleeve (06). The [height spacer plate](Suspension-spacers.3mf) supplies three sets of 1, 2, 4 and 8 mm rings. Print flat at 0.20 mm layers. Place the same combination between the roof and each sleeve to lower the mount by 0–15 mm in 1 mm steps. For a 10 mm drop, use an 8 mm and a 2 mm ring above each sleeve. Test with the empty pendant and remove the printed screws before installing equipment. The working stand uses the original 28 mm spacers and metal M3 × 45 mm screws.

### Using the 07a wrench and 07d vertical socket

The [driver](07a-Hex-driver-x1.stl) is one 54 × 13.2 × 3.6 mm part. Print it flat with **both sockets facing up**, without a brim or supports. Check that the slicer includes the raised key and the narrow tip. Trim any first-layer flare before use. The [STEP file](07a-Hex-driver.step) is available for fit adjustments.

- **Screw socket** — Line up the straight slot with the raised center key. Press the head all the way into the socket. The six walls surround the 5.5 mm hex while the key enters the slot. The opening is 5.8 mm across flats and 1.8 mm deep. The key measures 2.4 × 0.76 × 0.76 mm. Use light finger pressure. How much torque each surface carries depends on the print.
- **Vertical socket** — Print [07d](07d-Inline-socket-x1.stl) upright with its key up and rectangular opening down. Keep supports out of both openings. Check the short bridges in the slicer. Slip the rectangular end 4.6 mm onto the wrench tip until the shaft shoulders seat. The socket engages the same two surfaces as the wrench. Hold the socket in place by hand. It slides off for final seating in deep recesses. [Socket STEP](07d-Inline-socket.step) · [Vertical fit](https://reisenmiao.github.io/pico-sg90-lock-box/design/index.html?version=apex-03-balance&view=parts-inspector&part=InlineSocket&driver=vertical#model) · [Vertical cutaway](https://reisenmiao.github.io/pico-sg90-lock-box/design/index.html?version=apex-03-balance&view=parts-inspector&part=InlineSocket&driver=section#model)
- **Nut seat** — The 2.1 mm deep pocket supports a [standard M3 hex nut](https://www.tme.eu/Document/c024ef5d527d71462cbdb32e7b9d0ba0/BN_599_1_Bossard_1.pdf#page=1) measuring 5.5 mm across flats and 2.4 mm tall. The nut stands 0.3 mm above the rim. A 4 mm through-hole clears the screw. Keep the pocket facing up to start the nut. It also fits printed nut 08. Pair each nut with its matching thread.
- **Tip** — The socket rim cannot enter the deck and roof recesses. Switch to the narrow blade as the rim approaches the frame. Turn the unloaded deck over to reach the lower screws. Insert the 3.6 × 0.8 mm blade straight into the slot. Stop if it flexes or slips.

The [CORE One+ test plate](Driver-test.3mf) contains the wrench, vertical socket, one printed 16 mm screw and one matching printed nut. Select your printer and material in the slicer. See the [tool](https://reisenmiao.github.io/pico-sg90-lock-box/design/index.html?version=apex-03-balance&view=parts-inspector&part=HexDriver#model) or the [socket cutaway](https://reisenmiao.github.io/pico-sg90-lock-box/design/index.html?version=apex-03-balance&view=parts-inspector&part=HexDriver&driver=section#model) for the assembly orientation.

### Tool card with a one-piece rotary driver

[Spin the dial](https://reisenmiao.github.io/pico-sg90-lock-box/design/index.html?version=apex-03-balance&view=parts-inspector&part=ToolCard#model) · [Exploded view](https://reisenmiao.github.io/pico-sg90-lock-box/design/index.html?version=apex-03-balance&view=parts-inspector&part=ToolCard&tool=exploded#model) · [Two-part 3MF](Tool-card.3mf) · [Assembly STEP](Tool-card.step)

Print **07e and 07f**. Add one **M2.5 × 10 mm nylon screw** and one **M2.5 nut** (5 mm across flats, 2 mm thick) to the stand hardware list. The nut and screw appear in the assembly STEP only.

The 72 × 34 mm card has a 3.6 mm body and a 7.6 mm bearing housing. The assembled tool is 22 mm thick. The left socket grips the outer hex and straight slot together. The center socket holds an M3 nut. The 26 mm thumbwheel has 32 scallops for grip and an offset fingertip recess. Its round shaft turns inside the six-sided opening.

1. Open the 3MF at 100% in PrusaSlicer. Select your printer and filament. For the CORE One+, start with PETG, a 0.4 mm nozzle, 0.16 mm layers and four perimeters. Print the card sockets up and the driver dimple down, with the vertical socket and key facing up. Inspect the small key and the bridge over the dimple in the slicer.
2. Remove any first-layer flare. **Insert the nut first** into the rectangular pocket on top of the right housing. Stand it on edge with its threaded hole facing the screw hole in the right edge. Insert the driver from above and seat it fully.
3. Thread the screw in from the right until its tip enters the shaft groove. Start with about 0.9 mm between the underside of the head and the card edge. Gently lift the dial to check retention, then turn it through a full revolution.
4. To add drag, advance the screw in small steps and check rotation after each adjustment. The centered CAD model reaches contact at about 0.6 mm under the head. **Leave the head proud** and stop if the dial binds. To remove the driver, back the screw out of the groove.
5. Align the socket key with the straight slot of the printed screw before turning. Use the narrow blade on 07a for deeply recessed heads.

The nominal clearance between the shaft and each flat is 0.20 mm. STEP and STL checks covered rotation, retention and engagement with the 16 and 45 mm printed screws. Test the nut fit, drag and retention on your print before use.

## Balance in the CAD model

| Measure | Previous Twin | Balance |
| --- | ---: | ---: |
| Gaps between legs | 100° / 130° / 130° | 120° / 120° / 120° |
| Roof solid volume | 77.1 cm³ | 51.1 cm³ |
| Center of mass above desk | 66.8 mm | 61.149 mm |
| Horizontal distance from the central axis | 2.28 mm | 0.491 mm |

The Balance figures use the ring and Ø56 × 0.8 mm shim. These calculations treat all printed parts as solid material of equal density. They exclude hardware, devices and cables. Walls, infill, device weights and cable tension will affect a physical build. Test fit and stability before placing the phone underneath.

![The open roof and suspension screws](Roof.png)

The **inner three screws** attach the camera cradle. The **outer three** attach the legs. The rear spoke is the only one with both screw centers lined up along the same radius.

## Fit reference

| Feature | Size |
| --- | --- |
| Circular base | 244 mm diameter |
| Circular roof | 120 mm diameter, 8 mm thick, 36 mm center opening |
| Twin legs | 18 × 11 mm, each with two 4 × 166 mm straight slots |
| Height | 236 mm for the printed frame, 238 mm including the top screw heads |
| Camera support surface | 200 mm above the desk |
| Lens to reference phone display | Approximately 161 mm raised or 167 mm standard with a 9 mm thick phone |
| Phone envelope including case | 138–172 mm long, 64–92 mm wide, up to 16 mm thick in the CAD checks |
| Phone supports | 14 mm above the desk with the ring or standard clips, 20.2 mm with raised clips |
| Round charger | Ø56 × 6 mm with a 1.2 mm charging gap. The raised kit requires a low or bottom cable exit |
| Charger seat | 6 mm above the desk, 16 mm center vent, 8 mm deck height |
| Cable passage | 56 × 12 mm opening under the sliding cover, 6 mm wide × 4.8 mm deep channel underneath |
| Camera board reference | 67.6 × 28.3 mm including the antenna, before USB-C shell overhang |
| Board mounting | 30 mm channel, 22 mm opening, 0.85 mm side clearance and 3.15 mm ledge overlap per side when centered |

## ESP32-S3-CAM reference

![Lens side and microSD side of the diymore board](ESP32-S3-CAM.png)

[Camera STEP](ESP32-S3-CAM.step) · [Camera GLB](ESP32-S3-CAM.glb)

The diymore ESP32-S3-CAM N16R8 has a 62 mm carrier and a 17.9 mm wide antenna section. The OV5640 reference uses the pictured 8.2 mm square package, 20.8 mm overall flat flex assembly and 12.5 mm connector tail. The model shows the ribbon folded down to the socket.

The optical axis is estimated at 19 mm from the antenna tip. Component positions and heights, including the 0.8 mm trimmed pin ends and the 0.45 mm USB-C overhang, are estimates from the photos. Measure your board before relying on these clearances. The markings illustrate the photographed layout. Use the pinout for your board revision when wiring.

The camera STEP origin is at the optical axis on the front PCB surface, with +Y toward the antenna and +Z out through the lens. For the mounted position, rotate 180° about Y and translate 200.8 mm up along Z. The printed assembly files remain separate.

## Print the pieces

For the split deck, substitute 01a, 01b and two 01c links for part 01. Add four M2.5 × 6 mm screws and four matching nuts to the standard hardware count. The frame plates contain geometry and placement only. Set your printer, filament and bed exclusions in your slicer.

| Part | Quantity | Suggested finish |
| --- | ---: | --- |
| 01 Deck | 1 | Matte graphite |
| 02 Twin leg | 3 | Silver grey |
| 03 Circular roof | 1 | Matte graphite |
| [04a End guide · M2.5](04a-End-guide-M2.5-x4.stl) | 4 | Matte graphite |
| [04b Side guide · M2.5](04b-Side-guide-M2.5-x2.stl) | 2 | Signal orange |
| [05 Extended pendant](05-Pendant-x1.stl) | 1 | Matte graphite |
| 06 Spacer | 3 | Silver grey |
| [09 Slotted camera panel](09-Orange-clamp-x2.stl) | 2 | Signal orange |
| [10 Ring cover](10-Charger-ring-x1.stl) | 1 for the standard ring kit | Signal orange |
| [10 Standard stop](10-Charger-stop-x4.stl) or [10R Raised stop](10-Charger-stop-raised-x4.stl) | 4 of one height, only for the clip kits | Signal orange |
| [11 Standard shim](11-Charger-shim-0.8mm.stl) or [11R Raised shim](11-Charger-shim-7mm.stl) | 1 | Silver grey, Ø56 mm. Use the 0.8 mm shim with the ring |
| [12 Sliding cable cover](12-Cable-cover-x1.stl) | 1 | Matte graphite |

Print at 100% in millimetres. Suggested starting settings are PETG, 0.4 mm nozzle, 0.20 mm layers, four perimeters, five top and bottom layers and 20% infill. Print the deck flat and the cover with the ribs up. Inspect the 6 mm bridge over the underside channel for sag before fitting the cable. The struts lie on their broad faces. Check bridging under the canopy recesses and bed adhesion for the upright spacers. Measure the three finished sleeves together. They should have the same height and flat ends. Paint the recessed marks, pendant groove and leg stripes orange if you want the finish shown.

Remove any first-layer flare before checking the joints. Each panel measures 49.6 × 8.6 × 3 mm and prints flat. Assign orange PETG to the panels or print them separately.

## Hardware for the working stand

Use 20 metal screws and six nylon screws, each with a matching nut. Measure screw length under the head.

| Quantity | Item | Use |
| ---: | --- | --- |
| 6 | M3 × 16 mm socket-head screws | Feet and canopy |
| 3 | M3 × 45 mm socket-head screws | Suspend the camera |
| 9 | M3 hex nuts, 5.5 mm across flats, 2.4 mm thick | Legs and camera suspension |
| 4 | M2.5 × 6 mm socket-head screws | Four ring lugs or one per stop |
| 7 | M2.5 × 10 mm socket-head screws | Four end guides, two side guides and the cable cover |
| 2 | Insulating washers, 5 mm outside diameter, 2.7 mm bore, 1 mm thick | Trim a flat for the USB solder tabs |
| 11 | M2.5 metal hex nuts, 5 mm across flats, 2 mm thick | Six guides, four ring lugs or stops, and the cable cover |
| 6 | M2.5 × 10 mm nylon screws | Four at the orange panels and two at the USB posts |
| 6 | M2.5 nylon hex nuts | In rectangular pockets beneath the pendant |

The [BerryBase DBSET-25-NB kit](https://www.berrybase.de/380-teiliges-nylon-abstandshalter-sortiment-in-kunststoffbox-m2-5-schwarz) includes 4, 6 and 10 mm M2.5 nylon screws. Use the 10 mm screws here. The model assumes a nut 5 mm across flats and 2 mm thick. The purchased screw heads are illustrative. The preview retains the Ø5 × 2 mm panel heads and Ø4.5 × 2.5 mm USB heads. Check actual head sizes with sample 00h and verify clearance around the USB hardware.

All six rectangular seats have a **5.2 × 6.2 mm opening**. A nut measuring 5 mm across the flats has 0.1 mm nominal clearance per side. Test [sample 00h](00h-Panel-fastener-fit.stl) with the actual nylon nut before printing the cradle. The nut should seat without force and stay still as the screw turns.

The panels use 5.2 mm deep pockets with 7.34 mm between the two bearing surfaces. The USB pockets turn 90° and are 2 mm deep to keep 1.2 mm of material above the nut under the connector. With a 1 mm washer the USB grip is 7.436 mm. The modeled screw projects 0.66 mm past the nut at the panels and 0.564 mm at the USB posts.

The metal screws have modeled M2.5 heads 4.5 mm in diameter and 2.5 mm high, and M3 heads 5.5 mm in diameter and 3 mm high. Use a 2 mm hex key for the metal M2.5 screws, a 2.5 mm key for the M3 screws and a small spanner for the three exposed pendant nuts.

All six guides share the same geometry, with 3.1 mm bores, matching slots and 5.3 mm nut tracks. The separate files let you choose the color for each set. Keep the M3 frame joints as designed. A 6 mm hole alone would leave just 0.25 mm of wall on each side of the spacer waist. M6 hardware would require larger spacers, new fastener seats and changes to the leg joints.

## Assemble the camera

![Slotted panels fitted over the ESP32 headers](Mount.png)

*This image shows the original fasteners for reference. See the [updated 3D assembly](APEX-03-Balance-preview.glb) for the recessed nylon screws.*

**Install the panels before the roof.** The roof blocks straight screwdriver access. This mount assumes two rows of 20 pins with 2.54 mm pitch and 25.4 mm between rows. Check the header height and the pin positions on your board before tightening.

1. Insert four M2.5 nylon nuts from below. Use the four 5.2 mm deep rectangular pockets for the panels. Align two opposite nut flats with the long walls. Hold the nuts against their seats while starting the screws. Place the unplugged board lens down with the USB sockets above the extended end. Center the lens and check that the ribbon, controls and connectors clear the frame.
2. Count the pins on each row from the antenna. Lower the first orange panel over pins **1–3** and the second over **9–11**. Each 1.65 × 6.7 mm slot passes three pins. The panel undersides should rest on the yellow plastic header bases and the four raised stops. The CAD model leaves 0.46 mm minimum pin clearance and 0.73 mm above the microSD cover.
3. Face the Ø5.8 × 1.4 mm head recesses up. Insert two M2.5 × 10 mm nylon screws per panel through the Ø3.1 mm holes. Use a hand driver that fits your screws and alternate sides until the panels just seat. Stop if a pin touches the slot, the board bows, or a panel rocks. Check that the board is secure and both USB sockets are accessible.
4. Check the [two support posts and USB-C stops](Supports.png). The post bores are Ø3 mm on 24.9 mm centers. The PCB should rest on both posts, with each solder anchor above the cutout. The two rectangular stops under the sockets leave a modeled 0.24 mm gap. If a shell takes the load or the holes do not line up, stop and check the board dimensions.
5. Trim a flat on each 1 mm thick insulating washer, 1.65 mm from the hole center. Point the flat toward the nearest USB socket. Seat one M2.5 nylon nut under each post in its 2 mm deep rectangle, with two flats parallel to the USB edge. Insert an M2.5 × 10 mm nylon screw through each washer, board hole and post. Tighten just until seated. Check that the washers sit flat, both heads clear the solder tabs, the board stays flat and each plug can seat fully.

![The two USB-C sockets between the supported board screws](USB.png)

*The reference pictures show the earlier hardware. The updated support pads extend 1.35 mm farther at the USB edge. Both sockets cleared an 11.4 × 6 mm plug body in CAD. Test the actual cable housing before loading the stand.*

6. Lay out the **circular roof** with the orange ring facing up and the single rear spoke pointing away from you. The opening between the two front spokes faces you. Orient the board with the USB sockets on your left, as in the [overhead view](Plan.png). Put a 45 mm screw through each of the three inner mounting holes from above. Slide a printed spacer onto each screw from below.
7. Bring the pendant up beneath all three sleeves and install a nut under each hole. Tighten gradually by hand until the sleeves seat flat. Check that the three outer holes in the canopy are still free for the legs.

![Suspension, USB ports and camera from below](Pendant.png)

## Fit the wireless charger

**[Sliding cable cover](12-Cable-cover-x1.stl)** — The [deck](01-Deck-x1.stl) and the [split main section](01a-Deck-main-x1.stl) are flat beside the cable cover. Both use the same drawer rails and hidden screw slot. The 56 × 25 mm cover has a concave edge with a 30.25 mm radius. It follows the outer curve of the ring (29.90 mm radius), leaving an even **0.35 mm gap**. The high end sits 5.8 mm above the deck, covering the black strain relief and hidden nut. The shoulder follows a 15 mm radius in plan and drops 4.2 mm to the tail. It has a 2.2 mm upper fillet and a 1.5 mm lower fillet. The side profile of the raised section is shorter than its center. Guide the flexible lead down as soon as it leaves the black boot. Check that the actual cord can make the bend without being pinched. Print with the hooks up and enable build-plate supports under the low end. Remove supports before sliding the cover into the rails.

The cover has two continuous 20 mm hooks with 0.35 mm side clearance. Both runners slide into channels along the deck slot. The open ends beside the charger seat let you insert or remove the cover without flexing the hooks. The recessed screw slot and the hidden nut pocket work as a pair.

Use **Main View → Cover slide** to try 10 mm of travel on sample 00g. The orange cover sits at **2 mm** on the slider for all three Ø56 mm kits. Select **Underside** to see the screw head. **Show rails** removes the screw and lifts the cover with the nut still inside it. The render gallery still shows the earlier cover. The [updated 3D assembly](APEX-03-Balance-preview.glb) shows the curved joint and concealed fastener.

### Choose the height for a Ø56 × 6 mm puck

All kits use the same deck, cable cover and fasteners. Print the ring flat with the phone side down. Both Ø56 mm shims have a Ø16 mm center vent. Print the 7 mm shim with its 6 mm wide, 4.5 mm deep cable channel facing up. The channel leaves 2.5 mm of material underneath.

For the clip alternatives, use four matching stops and one shim. Each STL contains one piece. Print the stops flat on their long bases and check the underside of the short lip for sag. Remove any supports before fitting.

| Kit | Retainer | One shim (垫片) | Phone back above desk | Camera end and space below phone |
| --- | --- | --- | --- | --- |
| [Ring kit 3MF](Charger-ring.3mf) | [9.8 mm ring](10-Charger-ring-x1.stl) | [11 · 0.8 mm](11-Charger-shim-0.8mm.stl) | 14 mm | At APEX lettering, 6 mm above deck |
| [Standard clips 3MF](Charger-mount.3mf) | [10 · 9.8 mm](10-Charger-stop-x4.stl) | [11 · 0.8 mm](11-Charger-shim-0.8mm.stl) | 14 mm | At APEX lettering, 6 mm above deck |
| [Raised clips 3MF](Charger-raised.3mf) | [10R · 16 mm](10-Charger-stop-raised-x4.stl) | [11R · 7 mm](11-Charger-shim-7mm.stl) | 20.2 mm | Opposite APEX, 6.4 mm above the cover |

**Use one matching shim only.** All kits leave 0.2 mm under the retaining lip and a nominal 1.2 mm between the charging face and the phone before adding a case. Never stack shims. Use the 0.8 mm set only in the original orientation, with the camera bump toward the APEX lettering.

**Raised kit.** With the camera end over the stepped cable cover, a 5 mm bump reaches 15.2 mm above the desk. This leaves 1.4 mm above the high end of the cover. Measure the actual projection with your case fitted.

**Check the cable exit first.** A centered side lead on the raised puck clashes with the original cover. Use a low or bottom exit that lets the lead drop into the slot. A 4 mm cord needs its centerline at or below 11.2 mm above the desk where it enters the cover. Do not force the connector or pinch the cord.

1. Try the actual plug, cord and strain relief on sample 00g. The standard kit accepts the modeled 4 mm centered side lead.
2. Select **Charger fit** in the main view. Choose the kit and use **Lift ring** or **Open stops** to see how to load the puck. **Underside** shows the nut tracks and cable path.
3. Turn the cover **hooks up**. Drop a metal M2.5 nut (5 mm across flats, 2 mm thick) into the 6.4 × 5.4 mm rectangular opening with the flats parallel to the long edges of the cover. Slide the nut 6.6 mm along the pocket until its thread lines up with the round hole. Leave the shim and puck off the seat. Feed the unplugged USB plug edgewise through the 56 × 12 mm opening. Hold the lead low in the slot while inserting the cover. Route it along the underside channel around the rear foot screw.
4. Point the concave end toward the puck and the hooks down. Lower the hooks into the wide end by the charger seat, then slide the cover toward the single rear leg. Align the hole under the cover with the slot. From **under the deck**, insert one **M2.5 × 10 mm** socket-head screw upward through the recess into the nut. Start the screw loosely. The cover should slide 10 mm and stay captured by both rails.
5. Center the shim on the vent. Use the 0.8 mm shim with the ring or standard clips. Only the raised clips take the 7 mm shim, with its channel up toward the rear cover. Seat the puck with its cable toward the rear leg. Ease the cable into the channel. For all three kits, leave **2.25 mm between the curved cover edge and the puck**. Tighten the cover screw gently from below. The 4.5 mm diameter, 2.5 mm high screw head sits 0.3 mm above the desk when seated in its 5.2 mm wide recess. The tip has 0.3 mm of clearance inside the cover. Check the actual screw length before tightening to avoid pushing through the top. The highest part of the cover sits 0.2 mm below the phone back in the standard kit and 6.4 mm below it in the raised kit. Inspect the 0.5 mm wall beside the underside recess on sample 00g before printing the deck. Check that the cable is free and the deck sits flat.
6. **Ring** — Center the notch on the underside of the ring over the cable. Lower the ring over the puck and check for a uniform **0.35 mm gap** between the ring and the cover along the arc. Align the four lugs with the diagonal tracks at a 40 mm radius. Fit four **M2.5 × 6 mm** socket-head screws from above into metal nuts underneath. Tighten opposite pairs gently. The ring allows 0.3 mm radial clearance and overlaps 1.4 mm of the rim. Check that the cable is free.

   **Alternative clips** — Fit all four stops with their lips facing inward over the rim. Use one **M2.5 × 6 mm** socket-head screw per stop from above with a matching metal hex nut in the track underneath. Set the outer tails 0.5 mm beyond the 55 mark, toward 60. Leave about 0.25 mm between each stop and the puck. Each lip overlaps the rim by 1.95 mm at its center. Tighten opposite pairs gently and check that the screw tips clear the desk.
7. Lower the phone with the camera bump over the cable cover for the raised kit, or over the engraved front edge for the standard kit. Check that the phone sits flat, charges with the case on and lifts away without the puck following it. To remove the puck, undo the four screws and lift off the ring. For clips, loosen the screws and slide the stops 2.4 mm outward before lifting.

The main FreeCAD, STEP and GLB assemblies use the ring and Ø56 × 0.8 mm shim. The ring test plate includes the same parts and a sample seat. Select **Charger fit** to compare the two heights. The gallery below shows the earlier stops.

![Charger with the cover installed over the side lead](Floor.png)

![Charging cable running underneath the deck to the rear rim](Underside.png)

## Build the tripod

![Exploded assembly, with bottom screws omitted](Exploded.png)

1. Face the engraved APEX / 03 edge of the base toward you. Check the charger cable sits inside the underside channel and exits under the rear rim, clear of the rear foot screw.
2. Fit two **04a** guides at the front, two at the rear and one **04b** on each side. Place an M2.5 nut in each track from underneath and start an M2.5 × 10 mm screw from above. Point all six tall faces toward the center. Only the standard configuration lets these guides contact the phone.
3. Insert a nut sideways into each end of each leg. Both ends of each Twin leg fit the same style of pocket. Seat the lower tabs in the three base pockets so that the legs lean inward. Start the three 16 mm screws from underneath.
4. Lower the assembled canopy onto all three upper tabs. Face the sockets to your left and center the single rear pair of screw holes over the rear leg. Fit the last three 16 mm screws from above. Tighten all six gradually by hand. Check that the deck is flat. The nominal desk clearance under the feet screws is 0.4 mm and under the guide screws is 0.5 mm.
5. Check every joint over an empty desk. Plug the data cable into the socket marked OTG on your board while supporting the PCB by hand. Route the cable with slack to the left and support it on the desk. Keep it clear of the lens and check that cable movement cannot dislodge the board.

## Position the phone

Face the APEX lettering toward you. Slide the phone in from the front, screen up. Keep the back about 30 mm above the desk until it is centered over the charger.

- **Raised kit** — Insert the camera end first so it sits at the top, opposite the APEX logo and above the cable cover. Lower the phone onto the four raised stops. The original side guides end at 18.5 mm, **1.7 mm below the phone back**. They cannot restrain the raised phone. Center it by hand and check stability before releasing it.
- **Standard kit** — Insert the charging port first. Keep the camera bump over the engraved front edge, away from the cable. Lower the phone onto the ring or four standard stops. Check that it stays level when centered. Position the six guides near the edges with space for removal. The model uses 0.65 mm per side. Tighten gently and check the guides clear the buttons.

Connect the charger and confirm that the phone shows sustained charging. Check for unusual heat or repeated interruptions during a short supervised trial. If either occurs, unplug the charger and check fit and alignment against the charger's instructions. On the first lift, check that the puck stays under the ring or all four clips. If it pulls free, inspect the fit and screw tension. Remove the phone and release the puck before moving the stand.

Check the raw camera image with automatic cropping off. Confirm that all four corners and a small border are visible before enabling crop or calibrating the pointer. The original field-of-view estimate of 57.2° horizontal and 32.7° vertical applies to the standard height. Raising the phone brings it 6.2 mm closer to the lens and reduces the visible area. If coverage is tight, test the actual lens at the intended distance before printing the full frame. Rotate the preview if the charging edge appears at the top.

## Files and validation

- **APEX-03-Balance-preview.glb** shows the assembly with illustrative devices, hardware and finish. **Above.png** shows the canopy and the three support points.
- **APEX-03-Balance.step** and **APEX-03-Balance.FCStd** contain 20 printed solids, including the ring and a Ø56 × 0.8 mm shim for a Ø56 × 6 mm puck. The purchased charger and fasteners are excluded.
- **Circular-roof.step** and **03-Circular-roof-x1.stl** contain just the roof. Their lower face is at Z = 0, with the center at X = 60 and Y = 60 mm. Shift by (−60, −60, 228) mm to restore the location in the assembly.
- CAD checks cover 26 screws and nuts, three spacer seats, camera and USB clearance, and the insertion and viewing paths for 138 × 64, 150 × 71.9 and 172 × 92 mm phones. The ring and alternative stops were checked separately with the Ø56 × 6 mm puck and a 150 × 71.9 × 8.75 mm body. The raised cable check uses a low 4 mm lead under the cover. The body dimensions follow [Apple’s iPhone 17 Pro specifications](https://support.apple.com/en-us/125090). A full-width, 45 mm long test volume checks the available camera space. This is a clearance estimate for a centered phone. Physical fit, stability and charging performance remain untested. Verify the camera, case and cable on the actual stand. These checks use simplified solid envelopes.

![Roof from directly above](Top.png)
