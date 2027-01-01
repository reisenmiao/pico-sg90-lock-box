"""Publish the E-Paper build list after exporting the shells and hinges."""
from pathlib import Path
import json
from zipfile import ZipFile, ZIP_DEFLATED

root = Path('output/cad/prototype')
groups = {
    'Case': {'Vented base': 'SlideLock15-vented-base', 'E-paper lid': 'test-lid/SlideLock15-test-lid'},
    'Phone grip': {
        'Camera-end grip': 'phone-grip/Camera-grip',
        'USB-C end grip': 'phone-grip/USB-grip',
        'Back pad': 'phone-grip/Back-pad',
    },
    'Hinges': {
        'Long hinge · base': 'printed-hinges/LowerHingeBracket',
        'Long hinge · lid': 'printed-hinges/LidHingeBracket1',
        'Short hinge · base': 'printed-hinges/UpperHingeBracket',
        'Short hinge · lid': 'printed-hinges/LidHingeBracket2',
        'Cylindrical pin stopper': 'printed-hinges/HingePinGuard',
    },
    'Display and drive': {
        'Lower display strip': 'test-lid/DisplayStripLower',
        'Upper display strip': 'test-lid/DisplayStripUpper',
        'Motor cradle': 'test-lid/MotorCradle',
        'Lower slider guide': 'test-lid/SliderGuide1', 'Upper slider guide': 'test-lid/SliderGuide2',
    },
}
lines = ['# Prototype · SlideLock 15 E-Paper', '', 'Print one of each STL at 100% in millimeters. Test physical fit before committing to the full case.']
strip_guide = """# SlideLock 15 · horizontal display strips

Print one lower strip and one upper strip for the tracked prototype lid. Reuse the lid and hardware.
Use PETG at 100% scale, 0.4 mm nozzle, 0.20 mm layers, 3 perimeters, 15% infill.
Lay each part flat as supplied, countersinks on the bed. The support-free test slice
for both parts used 2.33 g of PETG in 10 min 36 s on the Prusa CORE One profile.

1. Clear the two Ø1.6 mm pilots on each strip and tap M2 × 0.4. Test thread fit gently.
2. Face the screen up with the SPI socket toward you. Place the slotted lower strip across
   the socket end under the PCB. Place the upper strip across the far end, with the
   recessed span under the ribbon. Only the four round M2 pads touch the board.
3. Use four M2 × 6 mm low button heads (Ø3.8 × 1.1 mm) through the PCB. Keep wire
   and solder joints clear of the 1.16 mm projecting tips. Plug in the cable from the open end.
4. Fit the module inside the lid before the perfboard. Fasten the feet from inside
   with four M2.5 × 8 mm 90° countersunk screws and sliding M2.5 nuts outside.
   Use the left track at X −17.25 and the right track at X 34.5 mm. The lower feet
   align at Y −6 mm. The upper feet sit at Y 69 mm on the left and 62 mm on the right.
5. Center the image and tighten gently. Check the glass for clearance and the ribbon
   for pinching. The PCB hole pitch is 33 × 84.5 mm. Check your module before assembly.

Dry-fit first. Printed strength and real module fit still need testing.
"""
with ZipFile(root/'Display-strips.zip', 'w', ZIP_DEFLATED) as kit:
    for end in ('Lower','Upper'):
        pad = root/(groups['Display and drive'][end+' display strip']+'.stl')
        kit.write(pad, pad.name)
    kit.writestr('README.md',strip_guide)
with ZipFile(root/'Phone-grip-TPU.zip', 'w', ZIP_DEFLATED) as kit, \
        ZipFile(root/'Phone-access-kit.zip', 'w', ZIP_DEFLATED) as upgrade:
    for path in groups['Phone grip'].values():
        file = root/(path+'.stl')
        kit.write(file, file.name)
        upgrade.write(file, 'TPU-95A/'+file.name)
    kit.write(root/'phone-grip/README.md', 'README.md')
    upgrade.write(root/'phone-grip/README.md', 'README.md')
    base = root/(groups['Case']['Vented base']+'.stl')
    upgrade.write(base, 'Rigid-PETG/'+base.name)
with ZipFile(root/'Prototype-STLs.zip', 'w', ZIP_DEFLATED) as kit:
    for group, parts in groups.items():
        lines.extend(['', '## '+group, ''])
        for label, path in parts.items():
            filename = path+'.stl'
            kit.write(root/filename,filename)
            lines.append(f'- [ ] 1 × [{label}]({filename})')
    lines.extend(['', '## Horizontal display strips', '',
        'Reuse the tracked lid. Fit the display with four M2 × 6 mm screws and the pads with four M2.5 × 8 mm countersunk screws and sliding nuts. See the [installation guide](test-lid/README.md).',
        '', '## Bare iPhone 17 Pro', '',
        'Use TPU 95A for both grips and the back pad. Use rigid PETG with supports for the vented base.',
        'The new lower shell opens the button recesses and both banks of sound ports. Reuse the lid, hinges and latch.',
        'Print the grips lip down as supplied. Add a 3 mm outer brim to the USB-C grip.',
        'Print the 0.50 mm pad flat in two 0.25 mm layers. See the [fit guide](phone-grip/README.md).',
        '', '## Hinge hardware and tests', '',
        'Use ten M2.5 × 5 mm PH1 screws from inside. Fit two Ø3 mm steel pins with 48 mm and 26 mm shafts. Face both heads toward the cylindrical stopper.',
        'Print the stopper upright with support under the raised foot. The optional nine-piece test plate includes both trial pins. Use steel pins for service.',
        '', '[Hinge installation](hinge-test/README.md) · [Display and drive](test-lid/README.md)'])
    (root/'README.md').write_text('\n'.join(lines)+'\n')
    for doc in ['README.md','hinge-test/README.md','test-lid/README.md','phone-grip/README.md']:
        kit.write(root/doc,doc)
Path('design/versions/prototype-print.js').write_text('window.prototypePrintParts = '+json.dumps(groups,ensure_ascii=False,indent=2)+';\n')
