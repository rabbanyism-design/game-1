import type { FaultType } from './types';

export type Language = 'en' | 'bn';

export interface FaultTranslation {
  title: string;
  customerSymptom: string;
  symptomClue: string;
}

export interface Translations {
  shopTitle: string;
  shopShort: string;
  themeShop: string;
  themeStall: string;
  themeKiosk: string;
  shopOpen: string;
  shopClosed: string;
  powerFlow: string;
  vr: string;
  exitVr: string;
  help: string;
  tickets: string;
  newBtn: string;
  settingsTitle: string;
  jobInfo: string;
  hideTools: string;
  showTools: string;
  spares: string;
  teardown: string;
  lightOn: string;
  lightOff: string;
  thermal: string;
  scope: string;
  camTop: string;
  camAngle: string;
  camShop: string;
  testBoot: string;
  scopeLabel: string;
  exitScope: string;
  walkedIn: string;
  waiting: string;
  assalamuAlaikum: string;
  giveQueueTime: string;
  jobLabel: string;
  see: string;
  serveNow: string;
  toastServeAnim: string;
  toastDrawerAnim: (timeLabel: string, name: string) => string;
  toastShopOpen: string;
  toastShopClosed: string;
  toastLangSwitched: string;
  toastPhoneClosedHint: string;
  toastTeardownOpened: string;
  toastTeardownClosed: string;
  promisedTimePassed: string;
  leftBonus: (mmss: string, bonus: number) => string;
  teardownTitle: string;
  teardownLayers: (open: number, total: number) => string;
  autoOpen: string;
  autoClose: string;
  layerOpen: string;
  layerShut: string;
  teardownNote: string;
  tools: {
    inspect: string;
    spudger: string;
    dc_power: string;
    multimeter: string;
    flux: string;
    hot_air: string;
    soldering_iron: string;
    tweezers: string;
  };
  uploadGlbBtn: string;
  proBadge: string;
  clearGlbBtn: string;
  toastRandomProblem: string;
  formatQueueTime: (minutes: number) => string;
  keypad: string;
  drawerBtn: string;
  drawerTitle: string;
  drawerSubtitle: string;
  drawerEmpty: string;
  customerSitting: string;
  customerLeftReturns: string;
  takeAndRepair: string;
  helpGuideTitle: string;
  helpGuideProgress: (done: number, total: number) => string;
  helpUseTool: (tool: string) => string;
  helpZoom: string;
  helpSteps: {
    dcTitle: string;
    dcInst: string;
    shieldTitle: string;
    shieldInst: (label: string) => string;
    probeTitle: (label: string) => string;
    probeInst: (mode: string, label: string, rail: string) => string;
    fluxTitle: (label: string) => string;
    fluxInst: (name: string, label: string) => string;
    removeTitle: (label: string) => string;
    removeInst: (temp: number, label: string) => string;
    placeTitle: (part: string) => string;
    placeInst: (part: string) => string;
    reflowTitle: string;
    reflowInst: string;
    reshieldTitle: string;
    reshieldInst: string;
    verifyTitle: string;
    verifyInst: string;
  };
  toastCustomerReturned: (name: string) => string;
  faults: Record<FaultType, FaultTranslation>;
}

const EN: Translations = {
  shopTitle: 'GSM Fix Mobile Shop',
  shopShort: 'GSM Fix',
  themeShop: 'Shop',
  themeStall: 'Stall',
  themeKiosk: 'Kiosk',
  shopOpen: 'OPEN',
  shopClosed: 'CLOSED',
  powerFlow: 'Power Flow',
  vr: 'VR',
  exitVr: 'Exit VR',
  help: 'Help',
  tickets: 'Tickets',
  newBtn: 'New',
  settingsTitle: 'Settings & Hostinger Deploy Pack',
  jobInfo: 'Job Info',
  hideTools: 'Hide Tools',
  showTools: 'Show Tools',
  spares: 'Spares:',
  teardown: 'Teardown',
  lightOn: 'Light',
  lightOff: 'Off',
  thermal: 'Thermal',
  scope: 'Scope',
  camTop: 'Top View',
  camAngle: '3D Angle',
  camShop: 'Shop View',
  testBoot: 'Test Boot',
  scopeLabel: 'SCOPE',
  exitScope: 'Exit',
  walkedIn: 'walked in',
  waiting: 'waiting',
  assalamuAlaikum: 'Assalamu Alaikum!',
  giveQueueTime: 'Queue time (stores phone in table drawer):',
  jobLabel: 'Job',
  see: 'See',
  serveNow: 'Serve Now',
  toastServeAnim: 'Taking phone from customer & placing under microscope...',
  toastDrawerAnim: (t, name) => `Stored ${name}'s phone in drawer (${t}).`,
  toastShopOpen: 'Shop is now OPEN — walk-in customers welcome!',
  toastShopClosed: 'Shop is now CLOSED — no new customers will enter.',
  toastLangSwitched: 'Language switched to English.',
  toastPhoneClosedHint: 'Phone is closed — use Auto Open or remove layers to repair.',
  toastTeardownOpened: 'Full phone opened! Click any part to inspect or repair.',
  toastTeardownClosed: 'Phone reassembled.',
  promisedTimePassed: 'Promised time passed',
  leftBonus: (mmss, bonus) => `${mmss} left (+$${bonus})`,
  teardownTitle: 'Full Phone Teardown',
  teardownLayers: (open, total) => `${open}/${total} layers opened · tap any part to inspect`,
  autoOpen: 'Auto Open',
  autoClose: 'Auto Close',
  layerOpen: 'OPEN',
  layerShut: 'SHUT',
  teardownNote: 'On the logic board: Wi-Fi/BT, NFC & UWB chips sit beside SoC, RAM & NAND.',
  tools: {
    inspect: 'Inspect',
    spudger: 'Shield',
    dc_power: 'DC Power',
    multimeter: 'Meter',
    flux: 'Flux',
    hot_air: 'Hot Air',
    soldering_iron: 'Soldering',
    tweezers: 'Tweezers',
  },
  uploadGlbBtn: 'Upload .GLB/.GLTF',
  proBadge: 'PRO',
  clearGlbBtn: 'Exit 3D Model',
  toastRandomProblem: 'New random fault generated on the workbench!',
  formatQueueTime: (minutes) => (minutes >= 60 ? `${minutes / 60}h` : `${minutes}m`),
  keypad: 'Keypad',
  drawerBtn: 'Drawer',
  drawerTitle: 'Table Drawer Phones',
  drawerSubtitle: 'Open drawer to view & pull queued devices',
  drawerEmpty: 'Drawer is empty. Queue a walk-in customer to store their phone here.',
  customerSitting: 'Waiting on shop chair',
  customerLeftReturns: 'Left shop — returns later',
  takeAndRepair: 'Take & Repair',
  helpGuideTitle: 'Step-by-Step Guide',
  helpGuideProgress: (done, total) => `${done} of ${total} done · Perform each step yourself`,
  helpUseTool: (tool) => `Use ${tool}`,
  helpZoom: 'Zoom',
  helpSteps: {
    dcTitle: 'Check DC Power draw',
    dcInst: 'Switch to DC Power and turn Output ON to observe idle current draw and symptom.',
    shieldTitle: 'Remove EMI shield can',
    shieldInst: (label) => `Switch to Shield tool and tap ${label} to expose hidden parts.`,
    probeTitle: (label) => `Probe ${label}`,
    probeInst: (mode, label, rail) =>
      `Select Meter (${mode}) and tap ${label} directly to confirm the faulty ${rail} reading.`,
    fluxTitle: (label) => `Apply flux to ${label}`,
    fluxInst: (name, label) => `Select Flux and tap ${name} (${label}) to prepare pads.`,
    removeTitle: (label) => `Hot-air remove ${label}`,
    removeInst: (temp, label) =>
      `Set Hot Air to ~${temp}°C, then press & hold ${label} until solder melts.`,
    placeTitle: (part) => `Place ${part}`,
    placeInst: (part) => `Select Tweezers, pick ${part}, and tap the empty pads.`,
    reflowTitle: 'Reflow replacement part',
    reflowInst: 'Hold Hot Air over the new part until the progress ring turns green.',
    reshieldTitle: 'Reinstall EMI shield (optional)',
    reshieldInst: 'Use Shield tool to snap the metal cover back on for full payout.',
    verifyTitle: 'Test & Verify Boot',
    verifyInst: 'Press "Test Boot" to verify the phone powers on and passes QA.',
  },
  toastCustomerReturned: (name) => `${name} is back to check on their phone!`,
  faults: {
    vdd_main_short: {
      title: 'Dead Short / Filter Cap',
      customerSymptom: 'Phone went dead overnight and gets hot right away when plugged in.',
      symptomClue: 'High idle draw & heat points to a shorted SMD capacitor on VDD_MAIN.',
    },
    open_resistor: {
      title: 'Open Sense Resistor',
      customerSymptom: 'Phone shows charging icon randomly or drops battery percentage fast.',
      symptomClue: 'Check series sense resistor continuity in Ohms (Ω) mode.',
    },
    blown_diode: {
      title: 'Blown Protection Diode',
      customerSymptom: 'Stopped working right after using a cheap car charger.',
      symptomClue: 'Over-voltage shorted the TVS protection diode near the USB port.',
    },
    bad_thermistor: {
      title: 'Temperature Warning Error',
      customerSymptom: 'Warning pops up: "Charging paused — phone temperature too high."',
      symptomClue: 'Measure the NTC thermistor in Ohms (Ω) mode to spot drifted resistance.',
    },
    pmic_short: {
      title: 'No Power / PMIC Short',
      customerSymptom: 'Screen stays completely black after liquid exposure.',
      symptomClue: 'Check PMIC output rail drop and thermal signature after DC power.',
    },
    no_charge_ic: {
      title: 'Not Charging',
      customerSymptom: 'Battery stays at 0% on multiple cables and adapters.',
      symptomClue: 'Probe TP_VBUS / Charging IC rail to verify 5V charging path.',
    },
    no_display_ic: {
      title: 'No Display / Backlight Dead',
      customerSymptom: 'Phone vibrates and rings, but display stays completely black.',
      symptomClue: 'Current draw looks normal — check the Display/Backlight IC rail.',
    },
    no_audio_ic: {
      title: 'No Audio / Dead Speaker',
      customerSymptom: 'Calls connect cleanly, but no ringtone or speaker sound comes out.',
      symptomClue: 'Phone boots fine — inspect the Audio Amplifier IC.',
    },
    bootloop_nand: {
      title: 'Boot Loop / Restarting',
      customerSymptom: 'Shows logo briefly and restarts continuously every few seconds.',
      symptomClue: 'Current spikes then drops in a loop — check NAND Flash Memory.',
    },
    no_service_rf: {
      title: 'No Service / Signal Lost',
      customerSymptom: 'SIM card is detected but signal bar always reads No Service.',
      symptomClue: 'Boot and screen work, pointing to the RF Transceiver IC.',
    },
  },
};

const BN: Translations = {
  shopTitle: 'জিএসএম ফিক্স মোবাইল শপ',
  shopShort: 'জিএসএম ফিক্স',
  themeShop: 'দোকান',
  themeStall: 'স্টল',
  themeKiosk: 'কিওস্ক',
  shopOpen: 'খোলা',
  shopClosed: 'বন্ধ',
  powerFlow: 'পাওয়ার ফ্লো',
  vr: 'ভিআর',
  exitVr: 'ভিআর বন্ধ',
  help: 'সাহায্য',
  tickets: 'টিকেট',
  newBtn: 'নতুন',
  settingsTitle: 'সেটিংস ও হোস্টিং ফাইল',
  jobInfo: 'কাজের তথ্য',
  hideTools: 'টুলস লুকান',
  showTools: 'টুলস দেখান',
  spares: 'পার্টস:',
  teardown: 'খুলুন',
  lightOn: 'লাইট',
  lightOff: 'বন্ধ',
  thermal: 'থার্মাল',
  scope: 'স্কোপ',
  camTop: 'উপর থেকে',
  camAngle: '৩ডি কোণ',
  camShop: 'দোকান দেখুন',
  testBoot: 'পাওয়ার টেস্ট',
  scopeLabel: 'মাইক্রোস্কোপ',
  exitScope: 'বের হন',
  walkedIn: 'এসেছেন',
  waiting: 'অপেক্ষায়',
  assalamuAlaikum: 'আসসালামু আলাইকুম!',
  giveQueueTime: 'সময় দিন (ফোন টেবিল ড্রয়ারে রাখা হবে):',
  jobLabel: 'কাজ',
  see: 'দেখুন',
  serveNow: 'এখনই কাজ নিন',
  toastServeAnim: 'কাস্টমারের কাছ থেকে ফোন নিয়ে মাইক্রোস্কোপের নিচে রাখা হচ্ছে...',
  toastDrawerAnim: (t, name) => `${name}-এর ফোন ড্রয়ারে রাখা হয়েছে (${t})।`,
  toastShopOpen: 'দোকান এখন খোলা — কাস্টমার আসতে পারবেন!',
  toastShopClosed: 'দোকান এখন বন্ধ — নতুন কাস্টমার প্রবেশ করবেন না।',
  toastLangSwitched: 'ভাষা বাংলায় পরিবর্তন করা হয়েছে।',
  toastPhoneClosedHint: 'ফোনটি বন্ধ অবস্থায় আছে — মেরামতের আগে খুলুন বা Auto Open চাপুন।',
  toastTeardownOpened: 'ফোন সম্পূর্ণ খোলা হয়েছে! যেকোনো পার্টস ট্যাপ করে দেখুন।',
  toastTeardownClosed: 'ফোন পুনরায় লাগানো হয়েছে।',
  promisedTimePassed: 'নির্ধারিত সময় পার হয়েছে',
  leftBonus: (mmss, bonus) => `${mmss} বাকি (+$${bonus})`,
  teardownTitle: 'সম্পূর্ণ ফোন খোলা (Teardown)',
  teardownLayers: (open, total) => `${open}/${total} লেয়ার খোলা · যেকোনো অংশে ট্যাপ করুন`,
  autoOpen: 'স্বয়ংক্রিয় খুলুন',
  autoClose: 'স্বয়ংক্রিয় বন্ধ',
  layerOpen: 'খোলা',
  layerShut: 'বন্ধ',
  teardownNote: 'মাদারবোর্ডে SoC, RAM ও NAND-এর পাশে Wi-Fi/BT, NFC ও UWB চিপ রয়েছে।',
  tools: {
    inspect: 'দেখুন',
    spudger: 'শিল্ড',
    dc_power: 'ডিসি পাওয়ার',
    multimeter: 'মিটার',
    flux: 'ফ্লাক্স',
    hot_air: 'হট এয়ার',
    soldering_iron: 'সোল্ডারিং',
    tweezers: 'টুইজার',
  },
  uploadGlbBtn: '.GLB/.GLTF আপলোড',
  proBadge: 'PRO',
  clearGlbBtn: 'মডেল বন্ধ করুন',
  toastRandomProblem: 'ওয়ার্কবেঞ্চে নতুন র‍্যান্ডম সমস্যা তৈরি হয়েছে!',
  formatQueueTime: (minutes) =>
    minutes >= 60 ? `${minutes / 60} ঘণ্টা` : `${minutes} মি.`,
  keypad: 'বাটন ফোন',
  drawerBtn: 'ড্রয়ার',
  drawerTitle: 'টেবিল ড্রয়ারের ফোনসমূহ',
  drawerSubtitle: 'জমা রাখা ফোন দেখতে ও কাজ নিতে ড্রয়ার খুলুন',
  drawerEmpty: 'ড্রয়ার খালি আছে। কোনো কাস্টমারকে সময় দিলে তার ফোন এখানে রাখা হবে।',
  customerSitting: 'দোকানের চেয়ারে বসে আছেন',
  customerLeftReturns: 'চলে গেছেন — সময় হলে ফিরবেন',
  takeAndRepair: 'বের করে কাজ নিন',
  helpGuideTitle: 'ধাপে ধাপে মেরামত গাইড',
  helpGuideProgress: (done, total) => `${done}/${total} সম্পন্ন · প্রতিটি ধাপ নিজে করুন`,
  helpUseTool: (tool) => `${tool} নিন`,
  helpZoom: 'জুম',
  helpSteps: {
    dcTitle: 'ডিসি পাওয়ার কারেন্ট চেক করুন',
    dcInst: 'ডিসি পাওয়ার টুলে গিয়ে Output চালু করে কারেন্ট ড্র এবং সমস্যা দেখুন।',
    shieldTitle: 'EMI শিল্ড কভার খুলুন',
    shieldInst: (label) => `শিল্ড টুল দিয়ে ${label} ট্যাপ করে ভেতরের পার্টস বের করুন।`,
    probeTitle: (label) => `${label} পরীক্ষা করুন`,
    probeInst: (mode, label, rail) =>
      `মিটার (${mode}) দিয়ে ${label} ট্যাপ করে ${rail} লাইনের সমস্যা নিশ্চিত করুন।`,
    fluxTitle: (label) => `${label}-এ ফ্লাক্স দিন`,
    fluxInst: (name, label) => `ফ্লাক্স টুল দিয়ে ${name} (${label}) এর প্যাডে ফ্লাক্স লাগান।`,
    removeTitle: (label) => `হট এয়ার দিয়ে ${label} তুলুন`,
    removeInst: (temp, label) =>
      `হট এয়ার ~${temp}°C রেখে ${label} এর ওপর চেপে ধরে রাখুন যতক্ষণ না সোল্ডার গলে যায়।`,
    placeTitle: (part) => `নতুন ${part} বসান`,
    placeInst: (part) => `টুইজার দিয়ে ${part} বেছে খালি প্যাডে ট্যাপ করে বসান।`,
    reflowTitle: 'নতুন পার্ট রিফ্লো (সোল্ডার) করুন',
    reflowInst: 'নতুন পার্টের ওপর হট এয়ার ধরে রাখুন যতক্ষণ না রিংটি সবুজ হয়।',
    reshieldTitle: 'EMI শিল্ড আবার লাগান (ঐচ্ছিক)',
    reshieldInst: 'সম্পূর্ণ পেমেন্ট পেতে শিল্ড টুল দিয়ে কভারটি আবার লাগিয়ে দিন।',
    verifyTitle: 'পাওয়ার টেস্ট ও যাচাই করুন',
    verifyInst: 'ফোন চালু হচ্ছে কিনা দেখতে "পাওয়ার টেস্ট" বাটনে চাপ দিন।',
  },
  toastCustomerReturned: (name) => `${name} তার ফোনের খবর নিতে আবার দোকানে ফিরে এসেছেন!`,
  faults: {
    vdd_main_short: {
      title: 'ডেড শর্ট / ফিল্টার ক্যাপাসিটর',
      customerSymptom: 'রাতে ফোন একদম বন্ধ হয়ে গেছে, চার্জারে লাগালেই সাথে সাথে গরম হয়ে যাচ্ছে।',
      symptomClue: 'অতিরিক্ত কারেন্ট ও গরম হওয়া VDD_MAIN লাইনে শর্ট ক্যাপাসিটরের লক্ষণ।',
    },
    open_resistor: {
      title: 'ওপেন সেন্স রেজিস্টর',
      customerSymptom: 'মাঝে মাঝে চার্জ দেখায় আবার ব্যাটারি পার্সেন্টেজ দ্রুত কমে যায়।',
      symptomClue: 'ওহম (Ω) মোডে সিরিজ সেন্স রেজিস্টরের মান পরীক্ষা করুন।',
    },
    blown_diode: {
      title: 'নষ্ট প্রটেকশন ডায়োড',
      customerSymptom: 'সস্তা কার চার্জার ব্যবহার করার পর থেকেই ফোন চালু হচ্ছে না।',
      symptomClue: 'অতিরিক্ত ভোল্টেজে USB পোর্টের পাশের TVS ডায়োড শর্ট হয়ে গেছে।',
    },
    bad_thermistor: {
      title: 'তাপমাত্রা সতর্কতা ত্রুটি',
      customerSymptom: 'স্ক্রিনে দেখাচ্ছে: "ফোন অতিরিক্ত গরম — চার্জিং বন্ধ রাখা হয়েছে।"',
      symptomClue: 'ওহম (Ω) মোডে NTC থার্মিস্টরের রেজিস্ট্যান্স মাপুন।',
    },
    pmic_short: {
      title: 'পাওয়ার নেই / PMIC শর্ট',
      customerSymptom: 'পানি লাগার পর থেকে স্ক্রিন একদম কালো হয়ে আছে, চালু হচ্ছে না।',
      symptomClue: 'ডিসি পাওয়ার দিয়ে PMIC আউটপুট লাইন ও থার্মাল হিট পরীক্ষা করুন।',
    },
    no_charge_ic: {
      title: 'চার্জ হচ্ছে না',
      customerSymptom: 'একাধিক ক্যাবল ও অ্যাডাপ্টার দিয়ে চেষ্টা করেও ব্যাটারি ০% হয়ে আছে।',
      symptomClue: 'TP_VBUS এবং চার্জিং IC লাইনে ৫ ভোল্ট আসছে কিনা পরীক্ষা করুন।',
    },
    no_display_ic: {
      title: 'ডিসপ্লে নেই / ব্যাকলাইট বন্ধ',
      customerSymptom: 'ফোন ভাইব্রেট করে এবং রিং বাজে, কিন্তু ডিসপ্লে পুরো কালো হয়ে আছে।',
      symptomClue: 'কারেন্ট ঠিক আছে — ডিসপ্লে/ব্যাকলাইট IC লাইন চেক করুন।',
    },
    no_audio_ic: {
      title: 'সাউন্ড নেই / স্পিকার বন্ধ',
      customerSymptom: 'কল ঢোকে ও কথা শোনা যায় না, কোনো রিংটোন বা স্পিকারের আওয়াজ আসছে না।',
      symptomClue: 'ফোন ঠিকভাবে চালু হয় — অডিও অ্যাম্পলিফায়ার IC পরীক্ষা করুন।',
    },
    bootloop_nand: {
      title: 'বুট লুপ / বারবার রিস্টার্ট',
      customerSymptom: 'লোগো কিছুক্ষণ দেখিয়ে প্রতি কয়েক সেকেন্ড পরপর রিস্টার্ট হচ্ছে।',
      symptomClue: 'কারেন্ট উঠে আবার পড়ে যাচ্ছে — NAND ফ্ল্যাশ মেমরি চেক করুন।',
    },
    no_service_rf: {
      title: 'নেটওয়ার্ক নেই / নো সার্ভিস',
      customerSymptom: 'সিম কার্ড পাচ্ছে কিন্তু সিগন্যাল বারে সবসময় No Service দেখাচ্ছে।',
      symptomClue: 'ডিসপ্লে ও বুট ঠিক আছে — RF ট্রান্সসিভার IC পরীক্ষা করুন।',
    },
  },
};

export function getTranslations(lang: Language): Translations {
  return lang === 'bn' ? BN : EN;
}
