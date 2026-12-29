"""Publish the E-Paper build list after exporting the shells and hinges."""
from pathlib import Path
import json
from zipfile import ZipFile, ZIP_DEFLATED

root = Path('output/cad/prototype')
groups = {
    'Case': {'Base': 'test-lid/SlideLock15-base', 'E-paper lid': 'test-lid/SlideLock15-test-lid'},
    'Hinges': {
        'Long hinge · base': 'printed-hinges/LowerHingeBracket',
        'Long hinge · lid': 'printed-hinges/LidHingeBracket1',
        'Short hinge · base': 'printed-hinges/UpperHingeBracket',
        'Short hinge · lid': 'printed-hinges/LidHingeBracket2',
        'Cylindrical pin stopper': 'printed-hinges/HingePinGuard',
    },
    'Display and drive': {
        'Display tray': 'test-lid/DisplayTray', 'Motor cradle': 'test-lid/MotorCradle',
        'Lower slider guide': 'test-lid/SliderGuide1', 'Upper slider guide': 'test-lid/SliderGuide2',
    },
}
lines = ['# Prototype · SlideLock 15 E-Paper', '', 'Print one of each STL at 100% in millimeters. Test physical fit before committing to the full case.']
with ZipFile(root/'Prototype-STLs.zip', 'w', ZIP_DEFLATED) as kit:
    for group, parts in groups.items():
        lines.extend(['', '## '+group, ''])
        for label, path in parts.items():
            filename = path+'.stl'
            kit.write(root/filename,filename)
            lines.append(f'- [ ] 1 × [{label}]({filename})')
    lines.extend(['', '## Hinge hardware and tests', '',
        'Use ten M2.5 × 5 mm PH1 screws from inside. Fit two Ø3 mm steel pins with 48 mm and 26 mm shafts. Face both heads toward the cylindrical stopper.',
        'Print the stopper upright with support under the raised foot. The optional nine-piece test plate includes both trial pins. Use steel pins for service.',
        '', '[Hinge installation](hinge-test/README.md) · [Display and drive](test-lid/README.md)'])
    (root/'README.md').write_text('\n'.join(lines)+'\n')
    for doc in ['README.md','hinge-test/README.md','test-lid/README.md']:
        kit.write(root/doc,doc)
Path('design/versions/prototype-print.js').write_text('window.prototypePrintParts = '+json.dumps(groups,ensure_ascii=False,indent=2)+';\n')
