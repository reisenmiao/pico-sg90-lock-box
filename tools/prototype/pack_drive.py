"""Pack both boards only after CAD generation and check_motor_fit.py."""
from zipfile import ZipFile
import motor_pcb as controller
import motor_tail_pcb as tail
from motor_pcb import zip_files
from check_motor_pcb import read_board,check_archive

def validate(board):
    layout=read_board(board.OUT/(board.NAME+'.kicad_pcb'))
    check_archive(layout,board.OUT/(board.NAME+'-Gerbers.zip'))

def pack():
    validate(controller)
    validate(tail)
    controller.pack()
    files=[tail.NAME+s for s in ('.kicad_pcb','-Gerbers.zip','.step')]
    files+=['Assembly.txt','BOM.csv','SlideLock-Motor-Drive.png','SlideLock-Motor-Drive.step']
    zip_files(tail.OUT/(tail.NAME+'-R1.zip'),{f:(tail.OUT/f).read_bytes() for f in files})
    # Keep the complete Print List download in sync with both board orders.
    # The motor kit lives at the root so its assembly guide opens first.
    kit = {'SlideLock15-Motor-JST.FCStd': (tail.OUT.parent/'phone-grip/SlideLock15-TPU.FCStd').read_bytes(),
           'MotorCradle.stl': (tail.OUT.parent/'test-lid/MotorCradle.stl').read_bytes()}
    for board in (controller,tail):
        with ZipFile(board.OUT/(board.NAME+'-R1.zip')) as archive:
            assert archive.testzip() is None
            for name in archive.namelist():
                assert archive.read(name)==(board.OUT/name).read_bytes()
                kit[('Controller/' if board is controller else '') + name] = archive.read(name)
            print(board.NAME,len(archive.namelist()),'verified files')
    bundle = tail.OUT/'SlideLock-Motor-JST.zip'
    zip_files(bundle, kit)
    with ZipFile(bundle) as archive:
        assert archive.testzip() is None
        assert set(archive.namelist()) == set(kit)
        print(bundle.name, len(kit), 'verified files')

if __name__=='__main__':
    pack()
