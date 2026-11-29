// Laptop parts shown in the exploded view, each tied to a fault category
// from the backend (app/services/taxonomy.py).
export const PARTS = {
  display: {
    label: "Display panel", fault: "screen", file: "screen.md",
    blurb: "Cracked glass, dead pixels, flicker, lines or no backlight.",
    symptom: "my laptop screen flickers and shows lines",
  },
  hinge: {
    label: "Hinges", fault: "hinge", file: "hinge.md",
    blurb: "Wobbly lid, creaking, cracked hinge mounts.",
    symptom: "hinge is loose and creaking",
  },
  keyboard: {
    label: "Keyboard", fault: "keyboard", file: "keyboard.md",
    blurb: "Dead or sticky keys, keys that stopped after a spill.",
    symptom: "some keyboard keys stopped working",
  },
  trackpad: {
    label: "Trackpad", fault: "trackpad", file: "trackpad.md",
    blurb: "Trackpad won't click, jumps around, or is pushed up (check the battery).",
    symptom: "trackpad is not clicking properly",
  },
  board: {
    label: "Motherboard", fault: "motherboard", file: "logic_board.md",
    blurb: "No power, won't boot, damaged components on the logic board.",
    symptom: "laptop won't turn on at all",
  },
  fan: {
    label: "Fan & heatsink", fault: "cooling", file: "fan.md",
    blurb: "Overheating, loud fan, throttling. Often fixed with cleaning and fresh thermal paste.",
    symptom: "laptop overheats and the fan is very loud",
  },
  ssd: {
    label: "SSD / storage", fault: "storage", file: "ssd.md",
    blurb: "Slow, failing or full drive. Swapping an SSD is one of the easiest upgrades.",
    symptom: "replace the ssd in my laptop",
  },
  ram: {
    label: "RAM", fault: "memory", file: "ram.md",
    blurb: "Crashes, beeps on boot, or upgrading memory.",
    symptom: "upgrade the RAM in my laptop",
  },
  wifi: {
    label: "Wi-Fi card", fault: "wifi", file: "wifi.md",
    blurb: "Wi-Fi drops or isn't detected; antenna cables can come loose.",
    symptom: "wifi keeps disconnecting",
  },
  port: {
    label: "Charging port", fault: "charging_port", file: "dc_jack.md",
    blurb: "Only charges at an angle, loose or burnt DC jack / USB-C port.",
    symptom: "laptop only charges when I hold the cable at an angle",
  },
  battery: {
    label: "Battery", fault: "battery", file: "battery.md",
    blurb: "Drains fast, won't hold charge, or is swollen. Stop using a swollen battery.",
    symptom: "battery drains fast and looks swollen",
  },
  speakers: {
    label: "Speakers", fault: "speaker", file: "speaker.md",
    blurb: "Crackling, distorted or no sound.",
    symptom: "laptop speakers crackle",
  },
  case: {
    label: "Bottom case", fault: "general", file: "teardown.md",
    blurb: "Screws and clips: the first step of almost every repair.",
    symptom: "how do I open the bottom case of my laptop",
  },
};
