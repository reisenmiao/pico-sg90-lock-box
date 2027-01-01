// Prototype material suggestions. Names are stable CAD mesh or Pico hierarchy IDs.
// A "Reference" can describe a feature inside a purchased assembly or a keep-out volume.
(() => {
  'use strict';
  const shared = new Map(), picoDrawer = new Map(), clearView = new Map(), slideLock = new Map();
  function add(kind, material, names, catalog = shared) {
    const suggestion = Object.freeze({kind, material});
    for (const name of names.split(' ')) catalog.set(name, suggestion);
  }
  const make = (material, names, catalog) => add('Fabricate', material, names, catalog);
  const buy = (material, names, catalog) => add('Buy', material, names, catalog);
  const reference = (material, names, catalog) => add('Reference', material, names, catalog);

  // Pico drawer, roof and individual button posts. The surface colors are independent.
  make('PETG filament', 'CabinetBody ReceiverBase LiftOffLid BoardCarrier Cap');
  buy('Adhesive-backed nylon glide, 3 mm thick including adhesive', 'DrawerGlide');
  buy('Double-sided acrylic foam mounting tape, 1 mm thick', 'LcdTape BoardTape CarrierTape');
  buy('A2 stainless steel screw', 'LcdScrew CaseScrew ServoScrew PcbScrew LockMountScrew ElectronicsScrew DisplayMountScrew LowerHingeScrew UpperHingeScrew HingeGuardScrew LockKeeperScrew MountScrew CamSetScrew MotorFaceScrew PerfMountScrew DisplayClipScrew');
  reference('Phone fit envelope', 'PhoneGauge PhoneReference_iPhone17Pro depositPhone');
  make('TPU 95A flexible filament', 'TPUCameraGrip TPUUSBGrip TPUBackPad');
  reference('Maximum overall phone size, including case, buttons and camera bump', 'PhoneGauge', picoDrawer);
  buy('USB power and data cable with a straight Micro-B plug (maximum 9 × 4 mm body) and 3 mm jacket', 'UsbCable', picoDrawer);
  make('PETG filament, matching the shell', 'UsbCableGate', picoDrawer);
  reference('Molded housing of the USB cable plug', 'UsbMicroPlug', picoDrawer);
  reference('Metal shell of the USB cable plug', 'UsbMicroNose', picoDrawer);
  buy('2.5 mm nylon cable tie for the jacket, outlet insert and strain-relief saddle', 'UsbCableTie', picoDrawer);
  buy('M2.5 × 6 mm low-profile button-head socket screw', 'LcdScrew PcbScrew ServoScrew', picoDrawer);
  buy('SG90 micro servo with two original mounting holes that accept M2.5 screws', 'sg90', picoDrawer);
  make('Two-layer 1.6 mm FR-4 mainboard with copper traces and plated holes', 'carrier', picoDrawer);
  buy('Two straight 20-pin strips, 2.54 mm pitch', 'pico-headers', picoDrawer);
  buy('1 × 4 right-angle male header, 2.54 mm pitch', 'j1', picoDrawer);
  buy('1 × 3 right-angle male header, 2.54 mm pitch', 'j2', picoDrawer);
  buy('Four 2.54 mm female jumper leads', 'j1-lead', picoDrawer);
  buy('Three female crimp contacts for the 2.54 mm housing on the shortened SG90 lead', 'j2-lead', picoDrawer);
  buy('Insulated stranded copper jumper harness', 'jumpers');
  buy('Raspberry Pi Pico module on FR-4', 'pico ElectronicsPicoPCB');
  buy('SG90 micro servo with plastic gear train', 'sg90');
  reference('Fittings supplied with the SG90 servo', 'sg90-detail');
  buy('Molded nylon single-arm horn for the SG90', 'sg90-arm horn');
  buy('LCD1602 module with LCD glass and FR-4 board', 'lcd1602 lcd');
  buy('Momentary tactile switch with metal snap dome', 'button-1 button-2 button-3 button-4 button-5 DisplaySwitch keys');
  buy('Adafruit #1009 tactile switch with square actuator · four through-hole leads', 'button-1 button-2 button-3 button-4', picoDrawer);
  buy('Solderless breadboard with spring contacts', 'breadboard');

  // ClearView uses machined transparent acrylic. SlideLock has printed enclosure parts.
  make('Clear cast PMMA acrylic stock', 'RearShellFit LidShellFit InnerCoverPanel RearLowerEar RearUpperEar LidLowerEar LidUpperEar', clearView);
  make('PETG filament', 'RearShellFit LidShellFit LidHingeBracket LowerHingeBracket UpperHingeBracket HingePinGuard SliderGuide MotorCradle DisplayEdgeClip', slideLock);
  make('Tapped stainless steel plate', 'MotorSaddle', slideLock);
  make('303 stainless steel rod', 'LowerPinA UpperPinA LockBolt');
  make('303 stainless steel bar', 'LockKeeper LockAngleStop LockHead');
  make('PETG filament', 'LockHousing LockMotorSeat DisplayBezel Button');
  make('304 stainless steel stock', 'LockRotaryLatch LockGearCarrierPlate LockGuideTrack');
  make('Acetal (POM) gear stock', 'LockGearA LockGearB LockGearOutput');
  buy('Ground steel dowel pin', 'LockGearAxleA LockGearAxleB');
  buy('Oil-impregnated bronze bearing', 'LockRotorBearing');

  // The ClearView motor is a modeled internal layout awaiting selection.
  reference('Steel motor housing', 'LockMotorCan');
  reference('Insulating molded motor end cap', 'LockMotorRearCap LockMotorFrontCap');
  reference('Steel shaft and pinion inside the motor', 'LockMotorShaft');
  reference('Laminated electrical steel in the motor armature', 'LockMotorArmature');
  reference('Permanent magnet inside the motor', 'LockMotorMagnet');
  reference('Enameled copper winding inside the motor', 'LockMotorCoil');
  reference('Segmented copper contact in the motor', 'LockMotorCommutator');
  reference('Motor brush contact, supplied with the motor', 'LockMotorBrush');
  make('Copper-clad FR-4 PCB', 'ElectronicsPCB DisplayPCB');
  buy('Brass PCB standoff', 'ElectronicsStandoff');
  reference('Controller footprint, component selection pending', 'ElectronicsMCU', clearView);
  reference('Motor driver footprint, component selection pending', 'ElectronicsMotorDriver', clearView);
  reference('Power regulation and protection footprint', 'ElectronicsPower');
  reference('Battery space reservation, cell selection pending', 'ElectronicsBatteryReference');
  buy('Two-pin insulated connector with crimp contacts', 'ElectronicsMotorConnector ElectronicsBatteryConnector');
  make('Insulated stranded copper hookup wire', 'ElectronicsMotorWirePlus ElectronicsBatteryWirePlus ElectronicsMotorWireMinus ElectronicsBatteryWireMinus');
  buy('Segment LCD glass assembly', 'DisplayReference');
  make('Silicone rubber support strip', 'DisplayGlassSupport');
  reference('Display driver clearance envelope', 'DisplayDriverEnvelope');
  buy('Flat-flex connector with plated contacts', 'DisplayFFCConnector MainDisplayConnector');
  buy('Flat flexible cable with insulated copper conductors', 'DisplayFFC');

  // SlideLock purchased modules, cut stock, and component keep-outs.
  buy('Brass heat-set threaded insert', 'LowerHingeInsert UpperHingeInsert HingeGuardInsert LockGuideInsert');
  buy('DFRobot FIT0302 metal gearmotor assembly', 'MotorBody');
  make('0.8 mm FR-4 · JST S2B-PH-K-S header · 1206 100 nF ceramic capacitor', 'MotorTailPCB', slideLock);
  make('1 mm FR-4 · JST S2B-PH-K-S header · four Ø0.60 mm tinned posts', 'ElectronicsMotorPH', slideLock);
  make('26 AWG stranded copper pair · two PHR-2 housings · four SPH-002T-P0.5S contacts', 'PHMotorHarness', slideLock);
  reference('Steel D-shaft supplied with the gearmotor', 'MotorOutputShaft');
  make('303 stainless steel bar, machined with the follower pin', 'DriveCam');
  make('Acetal (POM) bar for the sliding carriage', 'LockSlider');
  buy('Axially magnetized neodymium magnet', 'CamMagnet');
  buy('Packaged Hall-effect sensor', 'PositionSensor');
  make('0.65 mm stainless steel shim stock', 'MotorShim');
  make('0.60 mm clear polycarbonate sheet', 'ClearWindow');
  make('1 mm single-sided FR-4 copper-pad perfboard', 'ElectronicsPerfboard');
  buy('Waveshare 2.9-inch (B) e-paper module with driver PCB', 'DisplayEPaper29');
  reference('E-paper glass supplied with the display module', 'DisplayGlass');
  reference('Active pixel area of the display glass', 'DisplayActive');
  buy('Matching 8-pin display cable and plug', 'DisplaySPIConnector');
  reference('Clearance for the display driver and ribbon', 'DisplayBackReserve');
  buy('Adafruit 6092 charger module on FR-4', 'ElectronicsChargerPCB');
  buy('Pololu 2135 DRV8835 driver module on FR-4', 'ElectronicsMotorDriver', slideLock);
  buy('Protected EEMB 803448 lithium-polymer pouch cell', 'BatteryLiPo');
  buy('Removable electrically insulating adhesive pad', 'BatteryMountPad');
  reference('Clearance for the battery plug and adapter', 'BatteryPlugReserve');
  make('0.15 mm polyimide insulating film', 'ElectronicsHallFlex');

  // Additional objects in the archived timer mailbox use the same Pico kit.
  make('PETG filament', 'housing slotRoof depositTray depositSupport phoneCradle door pull hinge keeper');
  buy('Insulated Micro-USB power cable', 'usb');

  const products = {'pico-lockbox-pcb': picoDrawer, 'top-display': clearView, slider15: slideLock};
  window.suggestPartMaterial = (part, version = window.CONFIG?.version || window.PRODUCT_DATA?.config?.version) => {
    let name = typeof part === 'string' ? part : part?.name;
    // Pico hierarchy nodes carry a display name and a CAD ID. The hinged
    // products instead have numeric IDs and use their mesh name as the CAD key.
    if (typeof part === 'object' && part?.id && !/^\d+$/.test(part.id)) name = part.id;
    if (/^\d+$/.test(name) && version === (window.CONFIG?.version || window.PRODUCT_DATA?.config?.version)) {
      name = (window.PARTS || window.PRODUCT_DATA?.parts)?.find(item => item.id === name)?.name;
    }
    if (!name) return null;
    if(version==='slider15' && (part?.purchasedModule || window.CONFIG?.displayModule)==='Waveshare12956'){
      if(name==='DisplayEPaper29')return {kind:'Buy',material:'Waveshare 12956 · 2.9″ black-and-white e-paper module with driver PCB'};
      if(/^DisplaySPI/.test(name))return {kind:'Reference',material:'Eight-pin SPI connector and cable supplied with the display'};
      if(/^DisplayDriver/.test(name))return {kind:'Reference',material:'Surface-mount components supplied on the e-paper driver board'};
      if(/^Display(Flex|EndSeal)/.test(name))return {kind:'Reference',material:'Factory panel connection supplied with the display'};
    }
    if(version==='slider15' && /^BoardStud/.test(name))return {kind:'Buy',material:'Low-head M2.5 stud · 15 mm below head'};
    if(window.CONFIG?.prototypeModel && /^DisplayStrip(Lower|Upper)$/.test(name))return {kind:'Fabricate',material:'PETG filament · tap two Ø1.6 mm pilots M2 × 0.4 per strip'};
    if(version==='slider15' && name==='DisplayTray')return {kind:'Fabricate',material:'PETG filament · tap four Ø1.6 mm pilots for M2'};
    if(version==='slider15' && /^DisplayScrew/.test(name))return {kind:'Buy',material:'M2 × 6 mm stainless steel low button-head screw · Ø3.8 × 1.1 mm head'};
    if(version==='slider15' && /^DisplayTrackScrew/.test(name))return {kind:'Buy',material:'M2.5 × 8 mm stainless steel countersunk screw'};
    if(version==='slider15' && /^(TestNut|TopNut|DisplayTrackNut)/.test(name))return {kind:'Buy',material:'M2.5 hex nut · 5 mm across flats · 2 mm thick'};
    if(version==='slider15' && /Screw/.test(name))
      return {kind:'Buy',material:'M2.5 stainless steel · match head diameter and length'};
    const family = name.replace(/\d+$/, '');
    const catalog = products[version];
    return catalog?.get(name) || shared.get(name) || catalog?.get(family) || shared.get(family) || null;
  };
})();
