# SlideLock 15 sliding mounts and recessed e-paper

The [complete FreeCAD model](../phone-grip/SlideLock15-TPU.FCStd) includes the phone grips, lid, display and drive. Print the [lid](SlideLock15-test-lid.stl), [left display strip](DisplayStripLeft.stl), [right display strip](DisplayStripRight.stl) and [motor cradle](MotorCradle.stl) separately. If you already printed the tracked lid, reuse it and the same screws. Only the two display strips need printing. The [plain assembly](../SlideLock15-M25.FCStd) uses different motor and guide hardware.

## Hinge installation

Print the [stopper fit test](../hinge-test/Stopper-plate.stl) first. Use the Ø3 mm single-head pins and mount the matching HingePinGuard with two additional M2.5 × 5 mm screws. See the [assembly guide](../hinge-test/README.md) for screw sizes and the pin test. Use the revised [base](SlideLock15-base.stl), lid and four [matching hinge leaves](../printed-hinges/) together. Tap the leaves, then drive all eight BerryBase D7985 M2.5 × 5 mm PH1 pan-head screws from inside the empty shells before fitting the electronics.

## How to slide the nuts

Lay the lid face up with the battery disconnected and the base clear. Put an M2.5 hex nut (5 mm across flats, 2 mm tall) in a groove. A loose nut slides freely and can lift out. A threaded stud from inside keeps an installed nut on the lid. Loosen the nut a little, slide the attached part and nut together, then tighten. Use a 5 mm thin-wall socket with an outside diameter up to 7.6 mm. Print the fit sample first.

All five grooves are 7.8 mm wide and 1 mm deep, with 17.25 mm between centers. The outside tracks follow the existing 69 mm board mounting span. A nut projects 1 mm above the roof. Each groove has a continuous 3 mm through-slot with rounded ends. The table gives end centers in millimeters for the empty lid. Installed studs limit travel.

| Track | X | Start Y | End Y |
| --- | ---: | ---: | ---: |
| Left | −34.5 | −72 | 72 |
| Inner left | −17.25 | −72 | 72 |
| Center | 0 | −72 | −35 |
| Motor | 17.25 | −72 | −35 |
| Right | 34.5 | −72 | 72 |

The three long tracks have the same endpoints. The center and motor tracks stop below the covered cable exit. The center sample nuts line up with the motor and guide nuts.

**The two left slots expose the battery.** Fit the two 0.6 mm thick insulating adhesive strips on the solid areas at X −32 to −19.75 and X −14.75 to −5.5 mm. Both run from Y −67 to −21 mm. Leave the openings clear. The battery sits 0.6 mm below the roof and the motor sits 0.3 mm below the center slot. Keep screw tips and tools out of these areas. Test new mounts with the electronics removed.

## Lock fastener alignment

Both right-hand board studs and both lock guide studs share one continuous slot at X 34.5 mm. The four M2.5 drive nuts form a 17.25 × 18 mm rectangle. Dimensions below are stud centers in millimeters, measured from the CAD origin.

| Row Y | Motor X | Lock guide X |
| ---: | ---: | ---: |
| −46 | 17.25 | 34.5 |
| −64 | 17.25 | 34.5 |

Use the offset steel guide plate from the FreeCAD assembly with the matching [lower guide](SliderGuide1.stl) at Y −64 and [upper guide](SliderGuide2.stl) at Y −46. Each arm reaches 4.5 mm outward above the bolt shoe. The lower supports remain at X 30 mm. A straight post at X 34.5 mm would obstruct the bolt. The arm is 2.5 mm wide and fits a 2.9 mm pocket. Check the printed clearance before installing the plate.

## Recessed display and mounting strips

The [Waveshare 12956](https://www.waveshare.com/2.9inch-e-paper-module.htm) is the black-and-white 296 × 128 SPI module. The [manual](https://www.waveshare.com/wiki/2.9inch_e-Paper_Module_Manual) gives a board size of 89.5 × 38 mm, a 79 × 36.7 × 1.05 mm glass panel and a 66.89 × 29.05 mm active area. The [panel drawing on page 5](https://files.waveshare.com/upload/7/79/2.9inch-e-paper-v2-specification.pdf#page=5) places the active area 3 mm from the end opposite the ribbon. The [board outline](https://www.waveshare.com/img/devkit/LCD/2.9inch-e-Paper-Module/2.9inch-e-Paper-Module-details-size.jpg) sets the corner holes 2.5 mm from each edge.

Two narrow PETG pads support the PCB at its four corners. Each has two threaded M2 holes and two round feet that clamp to the lid tracks with M2.5 hardware. The slotted ribs leave the driver, connector and ribbon clear. No glue or tape is needed for the display.

The 29.05 × 66.89 mm opening matches the active area in portrait and widens by 0.8 mm on each side at the exterior. The glass sits 1.85 mm below the lid surface with a nominal 0.5 mm gap to the inner lip. The minimum nominal clearance above the screw heads is 0.41 mm.

| Joint | Qty | Hardware | Locations in mm |
| --- | ---: | --- | --- |
| Display to strips | 4 | M2 × 6 low button head, Ø3.8 × 1.1 head | X −6.5 and 26.5, Y −14.5 and 70 |
| Left strip to lid | 2 | M2.5 × 8 countersunk, Ø5 head, with M2.5 top nuts | X −17.25, Y −6 and 69 |
| Right strip to lid | 2 | M2.5 × 8 countersunk, Ø5 head, with M2.5 top nuts | X 34.5, Y −6 and 62 |

With the display face up and the plug toward you, the wider strip goes on the left. The mounting holes in the feet are 75 mm apart on the left and 68 mm apart on the right. The different offsets leave room for the charger and board stud. The four M2 screws engage 3.2 mm of plastic. Their tips extend 1.16 mm past the strips with 3.64 mm to the nominal perfboard surface. Keep leads and components away from the tips. The four M2.5 screws seat in recessed holes from inside. The right strip shares its track with the board and guide studs. There are 12 installed M2.5 nuts in total.

**Before printing**, check your module against the assumed 1.6 mm PCB, the 33 × 84.5 mm mounting pattern, panel position and thickness, and 4.4 mm rear component allowance. Test the M2 shanks in the board's nominal 2 mm holes without forcing them. Compare the ribbon fold, plug and cable bend to the model. The printed opening has no extra margin around the active pixels. Check the fit with the display off before tightening.

Print one of each strip as supplied, broad flat face and screw recesses on the bed, raised pads up. Use PETG, a 0.4 mm nozzle, 0.20 mm layers, three perimeters and 15% infill. No supports required in the test slice. Check hole sizes and both seating surfaces on your print.

## Install the hardware

- Use the widened cradle with Ø2.8 mm bores and the matching 6 mm wide steel saddle at X 17.25 mm. Pass the saddle studs through the cradle and short motor slot. Start the two motor nuts. Secure the cam, fit the guides to the slider and fully retract the bolt.
- Keep the bolt retracted while lifting the offset plate from below. Engage the follower pin in the plate and seat both arms in the open-bottom pockets. Pass both studs through the lower end of the right slot. Start the two guide nuts, align the rows, then tighten all four nuts. Retract the bolt again before removing the plate.
- Clear the four Ø1.6 mm pilots and tap M2 × 0.4. Fit one strip under each long edge of the module with the round feet pointing out. Align the two lower feet at the socket end. Gently tighten the four M2 screws against the PCB. Keep pressure off the glass and ribbon.
- Insert the eight-wire plug between the strips from the lock end. The underside is open. Provide strain relief and route the leads away from the bolt and screw tips. Only the first section of the leads is modeled.
- Lift the module into the lid pocket from inside. Fit four M2.5 × 8 mm countersunk screws through the feet into the tracks. Start the four nuts from above. Slide both strips together to center the pixels, hold the screw heads from below and tighten evenly. Check that the glass remains clear of the lip.
- Fit four headed M2.5 studs through the perfboard from underneath. The model uses a 15 mm shank and a 4.1 × 1.2 mm head. Hold the heads still and tighten the four nuts from above. Check insulation, port position and wiring slack.
- The four extra nuts shown in the viewer are optional spacing samples. Remove loose nuts before turning the lid over.

## Adjustment limits

**Adjust nuts** isolates the lid. A and B move the sample nuts. The display, board and drive sliders move each assembly with its installed nuts. The display has ±0.2 mm of adjustment to align the image with the opening. The board can move from −0.5 to +0.3 mm to keep the charger clear of the upper hinge screw. The motor and lock move together by ±3 mm with the lid detached. Return all offsets to zero before closing. The guide plate can hit the base when offset. Verify latch alignment and bolt motion by hand before power. Closing the editor restores nominal alignment. Preview changes do not edit the CAD.

CAD checks cover nominal fit, the active area opening, strip supports, sampled board, plug and module insertion, slot and tool clearance, and sampled offsets on the detached lid. Model threads are represented by smooth cylinders. Printed strength, thread retention, final cable routing, actual fastener fit and powered operation remain untested.
